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
  lastStopPosition: GPSPosition | null;
  lastStopTimestamp: number | null;
  
  startTracking: () => void;
  stopTracking: () => Promise<void>;
  toggleTracking: () => void;
  updatePosition: (position: GeolocationPosition) => void;
  setError: (error: string | null) => void;
  sendPositionToServer: (force?: boolean) => Promise<void>;
  sendFinalPosition: () => Promise<void>;
  sendPositionBeacon: () => void;
  sendFinalPositionBeacon: () => void;
  resumeTrackingIfNeeded: () => void;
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
      lastStopPosition: null,
      lastStopTimestamp: null,

      resumeTrackingIfNeeded: () => {
        const { isTracking, watchId } = get();
        
        if (isTracking && watchId === null) {
          get().startTracking();
        }
      },

      startTracking: () => {
        if (!navigator.geolocation) {
          set({ error: "La géolocalisation n'est pas supportée par ce navigateur", isTracking: false });
          return;
        }

        const { watchId: existingWatchId } = get();
        if (existingWatchId !== null) {
          navigator.geolocation.clearWatch(existingWatchId);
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
            error: null,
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

      stopTracking: async () => {
        const { watchId, currentPosition } = get();
        
        if (watchId !== null) {
          navigator.geolocation.clearWatch(watchId);
        }
        
        let positionToSend = currentPosition;
        
        if (!positionToSend && navigator.geolocation) {
          try {
            const freshPosition = await new Promise<GeolocationPosition>((resolve, reject) => {
              navigator.geolocation.getCurrentPosition(resolve, reject, {
                enableHighAccuracy: true,
                timeout: 5000,
                maximumAge: 0,
              });
            });
            positionToSend = {
              latitude: freshPosition.coords.latitude,
              longitude: freshPosition.coords.longitude,
              accuracy: freshPosition.coords.accuracy,
              timestamp: freshPosition.timestamp,
            };
          } catch (error) {
            console.error("Could not get fresh position:", error);
          }
        }
        
        if (positionToSend) {
          set({ 
            lastStopPosition: positionToSend,
            lastStopTimestamp: Date.now()
          });
          await get().sendFinalPosition();
        }
        
        set({ 
          isTracking: false, 
          watchId: null,
          currentPosition: null,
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
        const newPosition = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: position.timestamp,
        };
        set({
          currentPosition: newPosition,
        });
      },

      setError: (error: string | null) => {
        set({ error });
      },

      sendPositionToServer: async (force = false) => {
        const { currentPosition, isTracking, lastSentPosition, lastSentTimestamp } = get();
        
        if (!currentPosition || !isTracking) {
          return;
        }

        const now = Date.now();
        const MIN_TIME_BETWEEN_SENDS = 10000;
        const MIN_DISTANCE_METERS = 10;

        if (!force && now - lastSentTimestamp < MIN_TIME_BETWEEN_SENDS) {
          return;
        }

        if (!force && lastSentPosition) {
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

      sendFinalPosition: async () => {
        const { currentPosition, lastStopPosition } = get();
        const positionToSend = currentPosition || lastStopPosition;
        
        if (!positionToSend) {
          return;
        }

        try {
          const response = await fetch('/api/auditeur/position', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              latitude: positionToSend.latitude.toString(),
              longitude: positionToSend.longitude.toString(),
              isFinalPosition: true,
            }),
            keepalive: true,
          });

          if (response.ok) {
            set({ 
              lastSentPosition: positionToSend,
              lastSentTimestamp: Date.now() 
            });
          } else {
            console.error('Failed to send final position to server');
          }
        } catch (error) {
          console.error('Error sending final position:', error);
        }
      },

      sendPositionBeacon: () => {
        const { currentPosition, lastStopPosition, isTracking } = get();
        const positionToSend = currentPosition || lastStopPosition;
        
        if (!positionToSend || !isTracking) {
          return;
        }

        const data = JSON.stringify({
          latitude: positionToSend.latitude.toString(),
          longitude: positionToSend.longitude.toString(),
        });

        if (navigator.sendBeacon) {
          const blob = new Blob([data], { type: 'application/json' });
          navigator.sendBeacon('/api/auditeur/position', blob);
        } else {
          fetch('/api/auditeur/position', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: data,
            keepalive: true,
          }).catch(() => {});
        }

        set({ 
          lastSentPosition: positionToSend,
          lastSentTimestamp: Date.now()
        });
      },

      sendFinalPositionBeacon: () => {
        const { currentPosition, lastStopPosition, isTracking } = get();
        const positionToSend = currentPosition || lastStopPosition;
        
        if (!positionToSend || !isTracking) {
          return;
        }

        const data = JSON.stringify({
          latitude: positionToSend.latitude.toString(),
          longitude: positionToSend.longitude.toString(),
          isFinalPosition: true,
        });

        if (navigator.sendBeacon) {
          const blob = new Blob([data], { type: 'application/json' });
          navigator.sendBeacon('/api/auditeur/position', blob);
        } else {
          fetch('/api/auditeur/position', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: data,
            keepalive: true,
          }).catch(() => {});
        }

        set({ 
          lastSentPosition: positionToSend,
          lastSentTimestamp: Date.now()
        });
      },

    }),
    {
      name: 'gps-tracking-storage',
      partialize: (state) => ({
        isTracking: state.isTracking,
        currentPosition: state.currentPosition,
        lastStopPosition: state.lastStopPosition,
        lastStopTimestamp: state.lastStopTimestamp,
        lastSentPosition: state.lastSentPosition,
        lastSentTimestamp: state.lastSentTimestamp,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.watchId = null;
          if (state.isTracking) {
            setTimeout(() => {
              useGPSStore.getState().resumeTrackingIfNeeded();
            }, 100);
          }
        }
      },
    }
  )
);

export const useGPSStore = createGPSStore();
