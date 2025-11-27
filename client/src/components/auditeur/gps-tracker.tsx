import { useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Navigation, MapPin } from "lucide-react";
import { useGPSStore } from "@/stores/gps-store";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface GPSTrackerProps {
  compact?: boolean;
}

export function GPSTracker({ compact = false }: GPSTrackerProps) {
  const { 
    isTracking, 
    currentPosition, 
    toggleTracking, 
    error: gpsError,
    lastStopPosition,
    lastStopTimestamp,
    resumeTrackingIfNeeded
  } = useGPSStore();
  const { toast } = useToast();

  useEffect(() => {
    resumeTrackingIfNeeded();
  }, [resumeTrackingIfNeeded]);

  useEffect(() => {
    if (gpsError) {
      toast({
        title: "Erreur GPS",
        description: gpsError,
        variant: "destructive",
      });
    }
  }, [gpsError, toast]);

  useEffect(() => {
    const handleBeforeUnload = () => {
      const state = useGPSStore.getState();
      if (state.isTracking) {
        state.sendFinalPositionBeacon();
      }
    };

    const handleVisibilityChange = () => {
      const state = useGPSStore.getState();
      if (document.visibilityState === 'hidden' && state.isTracking) {
        state.sendPositionBeacon();
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full ${isTracking ? "bg-green-500 animate-pulse" : "bg-muted-foreground"}`} />
        <span className="text-xs text-muted-foreground">
          {isTracking ? "GPS actif" : "GPS inactif"}
        </span>
      </div>
    );
  }

  return (
    <Card className={`overflow-hidden ${isTracking ? "border-green-200 dark:border-green-900/50" : ""}`}>
      <div className={`h-1 ${isTracking ? "bg-green-500" : "bg-muted"}`} />
      <CardContent className="p-4">
        <div className="flex items-start md:items-center justify-between gap-3">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className={`w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center shrink-0 ${
              isTracking
                ? "bg-green-100 dark:bg-green-900"
                : "bg-muted"
            }`}>
              <Navigation className={`w-5 h-5 md:w-6 md:h-6 ${
                isTracking ? "text-green-600" : "text-muted-foreground"
              }`} />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-sm md:text-base">Suivi GPS</h3>
              <p className="text-xs md:text-sm text-muted-foreground">
                {isTracking ? "Position enregistrée en temps réel" : "Suivi désactivé"}
              </p>
              
              {isTracking && currentPosition && (
                <div className="flex items-center gap-1 mt-1">
                  <MapPin className="w-3 h-3 text-muted-foreground" />
                  <p className="text-[10px] md:text-xs text-muted-foreground font-mono truncate">
                    {currentPosition.latitude.toFixed(6)}, {currentPosition.longitude.toFixed(6)}
                  </p>
                </div>
              )}
              
              {!isTracking && lastStopPosition && lastStopTimestamp && (
                <div className="mt-1 space-y-0.5">
                  <div className="flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-muted-foreground" />
                    <p className="text-[10px] md:text-xs text-muted-foreground font-mono truncate">
                      {lastStopPosition.latitude.toFixed(6)}, {lastStopPosition.longitude.toFixed(6)}
                    </p>
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    Dernière position: {format(new Date(lastStopTimestamp), "dd/MM/yyyy 'à' HH:mm:ss", { locale: fr })}
                  </p>
                </div>
              )}
            </div>
          </div>
          <Button
            variant={isTracking ? "destructive" : "default"}
            size="sm"
            onClick={toggleTracking}
            className="shrink-0"
            data-testid="button-toggle-gps"
          >
            {isTracking ? "Arrêter" : "Démarrer"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
