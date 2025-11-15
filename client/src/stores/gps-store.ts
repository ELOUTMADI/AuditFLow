import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface GPSPosition {
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: number;
}

interface GPSStore {
  isTracking: boolean;
  currentPosition: GPSPosition | null;
  watchId: number | null;
  error: string | null;
  lastSentPosition: GPSPosition | null;
  lastSentTimestamp: number;
  
  startTracking: () => void;
  stopTracking: () => void;
  toggleTracking: () => void;
  updatePosition: (position: GeolocationPosition) => void;
  setError: (error: string | null) => void;
  sendPositionToServer: () => Promise<void>;
}

const createGPSStore = () => create<GPSStore>()(
  persist(
    (set, get) => ({
      isTracking: false,
      currentPosition: null,
      watchId: null,
      error: null,
      lastSentPosition: null,
      lastSentTimestamp: 0,

      startTracking: () => {
        if (!navigator.geolocation) {
          set({ error: "La géolocalisation n'est pas supportée par ce navigateur", isTracking: false });
          return;
        }

        try {
          const watchId = navigator.geolocation.watchPosition(
            (position) => {
              get().updatePosition(position);
              get().sendPositionToServer();
            },
            (error) => {
              console.error("GPS error:", error);
              let errorMessage = "Erreur GPS inconnue";
              switch (error.code) {
                case error.PERMISSION_DENIED:
                  errorMessage = "Permission de localisation refusée";
                  get().stopTracking();
                  break;
                case error.POSITION_UNAVAILABLE:
                  errorMessage = "Position non disponible";
                  break;
                case error.TIMEOUT:
                  errorMessage = "Timeout de localisation";
                  break;
              }
              set({ error: errorMessage });
            },
            {
              enableHighAccuracy: true,
              timeout: 10000,
              maximumAge: 0,
            }
          );

          set({ 
            isTracking: true, 
            watchId, 
            error: null 
          });
        } catch (error) {
          console.error("Synchronous GPS error:", error);
          set({ 
            error: error instanceof Error ? error.message : "Erreur lors du démarrage du GPS",
            isTracking: false,
            watchId: null
          });
        }
      },

      stopTracking: () => {
        const { watchId } = get();
        if (watchId !== null) {
          navigator.geolocation.clearWatch(watchId);
        }
        set({ 
          isTracking: false, 
          watchId: null,
          error: null 
        });
      },

      toggleTracking: () => {
        const { isTracking } = get();
        if (isTracking) {
          get().stopTracking();
        } else {
          get().startTracking();
        }
      },

      updatePosition: (position: GeolocationPosition) => {
        set({
          currentPosition: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            timestamp: position.timestamp,
          },
        });
      },

      setError: (error: string | null) => {
        set({ error });
      },

      sendPositionToServer: async () => {
        const { currentPosition, isTracking, lastSentPosition, lastSentTimestamp } = get();
        
        if (!currentPosition || !isTracking) {
          return;
        }

        const now = Date.now();
        const MIN_TIME_BETWEEN_SENDS = 10000;
        const MIN_DISTANCE_METERS = 10;

        if (now - lastSentTimestamp < MIN_TIME_BETWEEN_SENDS) {
          return;
        }

        if (lastSentPosition) {
          const latDiff = Math.abs(currentPosition.latitude - lastSentPosition.latitude);
          const lonDiff = Math.abs(currentPosition.longitude - lastSentPosition.longitude);
          const distanceChanged = Math.sqrt(latDiff * latDiff + lonDiff * lonDiff) * 111000;
          
          if (distanceChanged < MIN_DISTANCE_METERS) {
            return;
          }
        }

        try {
          const response = await fetch('/api/auditeur/position', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              latitude: currentPosition.latitude.toString(),
              longitude: currentPosition.longitude.toString(),
            }),
          });

          if (response.ok) {
            set({ 
              lastSentPosition: currentPosition,
              lastSentTimestamp: now 
            });
          } else {
            console.error('Failed to send position to server');
          }
        } catch (error) {
          console.error('Error sending position:', error);
        }
      },

    }),
    {
      name: 'gps-tracking-storage',
      partialize: (state) => ({
        isTracking: state.isTracking,
      }),
    }
  )
);

export const useGPSStore = createGPSStore();
