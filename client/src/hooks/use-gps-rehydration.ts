import { useEffect, useRef } from 'react';
import { useGPSStore } from '@/stores/gps-store';

export function useGPSRehydration() {
  const hasInitiated = useRef(false);
  const hasConfirmedSuccess = useRef(false);
  const isTracking = useGPSStore((state) => state.isTracking);
  const watchId = useGPSStore((state) => state.watchId);
  const startTracking = useGPSStore((state) => state.startTracking);
  const stopTracking = useGPSStore((state) => state.stopTracking);
  const error = useGPSStore((state) => state.error);

  useEffect(() => {
    if (hasConfirmedSuccess.current) return;
    if (!isTracking) return;
    
    if (watchId !== null) {
      hasConfirmedSuccess.current = true;
      console.log('GPS tracking successfully rehydrated');
      return;
    }
    
    if (!hasInitiated.current) {
      console.log('GPS tracking was active - restarting after page reload...');
      hasInitiated.current = true;
      try {
        startTracking();
      } catch (err) {
        console.error('Failed to start GPS tracking:', err);
        stopTracking();
        hasInitiated.current = false;
      }
    }
  }, [isTracking, watchId, startTracking, stopTracking]);

  useEffect(() => {
    if (!hasInitiated.current || hasConfirmedSuccess.current) return;
    
    if (watchId === null && (error || !isTracking)) {
      console.log('GPS rehydration failed - resetting state to allow retry');
      if (isTracking) {
        stopTracking();
      }
      hasInitiated.current = false;
    }
  }, [isTracking, watchId, error, stopTracking]);
}
