import { useState, useEffect } from "react";
import { useRoute } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Audit } from "@shared/schema";
import { MapPin, Camera, Navigation, Check, ArrowLeft } from "lucide-react";
import { ObjectUploader } from "@/components/ObjectUploader";
import { Link } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

export default function AuditExecutionPage() {
  const [, params] = useRoute("/auditeur/audit/:id");
  const auditId = params?.id;
  const [observations, setObservations] = useState("");
  const [isTrackingEnabled, setIsTrackingEnabled] = useState(false);
  const [currentPosition, setCurrentPosition] = useState<GeolocationPosition | null>(null);
  const { toast } = useToast();

  const { data: audit, isLoading } = useQuery<Audit>({
    queryKey: ["/api/audits", auditId],
    enabled: !!auditId,
  });

  useEffect(() => {
    if (audit?.observations) {
      setObservations(audit.observations);
    }
  }, [audit]);

  // GPS Tracking
  useEffect(() => {
    let watchId: number | null = null;

    if (isTrackingEnabled && navigator.geolocation) {
      watchId = navigator.geolocation.watchPosition(
        (position) => {
          setCurrentPosition(position);
          // Send position to backend
          apiRequest("POST", "/api/auditeur/position", {
            latitude: position.coords.latitude.toString(),
            longitude: position.coords.longitude.toString(),
          }).catch(console.error);
        },
        (error) => {
          console.error("Geolocation error:", error);
          toast({
            title: "Erreur GPS",
            description: "Impossible d'obtenir votre position",
            variant: "destructive",
          });
        },
        {
          enableHighAccuracy: true,
          maximumAge: 0,
        }
      );
    }

    return () => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [isTrackingEnabled, toast]);

  const startAuditMutation = useMutation({
    mutationFn: async () => {
      const position = currentPosition || (await getCurrentPosition());
      await apiRequest("PATCH", `/api/audits/${auditId}/start`, {
        latitude: position.coords.latitude.toString(),
        longitude: position.coords.longitude.toString(),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/audits", auditId] });
      toast({
        title: "Audit démarré",
        description: "Votre position GPS a été enregistrée",
      });
    },
  });

  const updateObservationsMutation = useMutation({
    mutationFn: async (obs: string) => {
      await apiRequest("PATCH", `/api/audits/${auditId}`, {
        observations: obs,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/audits", auditId] });
      toast({
        title: "Observations enregistrées",
      });
    },
  });

  const completeAuditMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("PATCH", `/api/audits/${auditId}/complete`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/audits", auditId] });
      queryClient.invalidateQueries({ queryKey: ["/api/auditeur/audits"] });
      toast({
        title: "Audit terminé",
        description: "L'audit a été marqué comme réalisé",
      });
    },
  });

  const getCurrentPosition = (): Promise<GeolocationPosition> => {
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
      });
    });
  };

  const handleGetUploadParams = async () => {
    const response = await apiRequest("POST", "/api/objects/upload");
    return {
      method: "PUT" as const,
      url: response.uploadURL,
    };
  };

  const handleUploadComplete = async (result: any) => {
    const uploadedFiles = result.successful;
    for (const file of uploadedFiles) {
      const position = currentPosition || (await getCurrentPosition());
      await apiRequest("POST", `/api/audits/${auditId}/photos`, {
        lienPhoto: file.uploadURL,
        description: file.name,
        latitude: position.coords.latitude.toString(),
        longitude: position.coords.longitude.toString(),
      });
    }
    toast({
      title: "Photos ajoutées",
      description: `${uploadedFiles.length} photo(s) téléchargée(s)`,
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background p-6">
        <Skeleton className="h-96 w-full max-w-2xl mx-auto" />
      </div>
    );
  }

  if (!audit) {
    return (
      <div className="min-h-screen bg-background p-6 flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="p-12 text-center">
            <p className="text-muted-foreground">Audit non trouvé</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-6 max-w-3xl">
        {/* Header */}
        <div className="mb-6">
          <Link href="/auditeur">
            <Button variant="ghost" size="sm" className="mb-4">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Retour
            </Button>
          </Link>
          <div className="flex items-center justify-between mb-2">
            <h1 className="text-2xl md:text-3xl font-semibold">
              Exécution d'audit
            </h1>
            <Badge className={
              audit.statutAudit === "planifie"
                ? "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
                : "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200"
            }>
              {audit.statutAudit === "planifie" ? "Planifié" : "En cours"}
            </Badge>
          </div>
          <p className="text-muted-foreground font-mono text-sm">
            {format(new Date(audit.dateAudit), "dd MMMM yyyy 'à' HH:mm", { locale: fr })}
          </p>
        </div>

        {/* GPS Tracking Toggle */}
        <Card className="mb-6">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                  isTrackingEnabled
                    ? "bg-green-100 dark:bg-green-900"
                    : "bg-gray-100 dark:bg-gray-800"
                }`}>
                  <Navigation className={`w-6 h-6 ${
                    isTrackingEnabled ? "text-green-600" : "text-gray-400"
                  }`} />
                </div>
                <div>
                  <h3 className="font-semibold">Suivi GPS</h3>
                  <p className="text-sm text-muted-foreground">
                    {isTrackingEnabled ? "Activé - Position en cours d'enregistrement" : "Désactivé"}
                  </p>
                  {currentPosition && (
                    <p className="text-xs text-muted-foreground font-mono mt-1">
                      {currentPosition.coords.latitude.toFixed(6)}, {currentPosition.coords.longitude.toFixed(6)}
                    </p>
                  )}
                </div>
              </div>
              <Button
                variant={isTrackingEnabled ? "destructive" : "default"}
                onClick={() => setIsTrackingEnabled(!isTrackingEnabled)}
                data-testid="button-toggle-gps"
              >
                {isTrackingEnabled ? "Désactiver" : "Activer"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Start Audit Button */}
        {audit.statutAudit === "planifie" && (
          <Card className="mb-6">
            <CardContent className="p-6">
              <Button
                className="w-full"
                size="lg"
                onClick={() => startAuditMutation.mutate()}
                disabled={startAuditMutation.isPending}
                data-testid="button-start-audit"
              >
                <MapPin className="w-5 h-5 mr-2" />
                Démarrer l'audit (Capturer position GPS)
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Photo Upload */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Camera className="w-5 h-5" />
              Photos (1-10 JPEG)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ObjectUploader
              maxNumberOfFiles={10}
              onGetUploadParameters={handleGetUploadParams}
              onComplete={handleUploadComplete}
              variant="outline"
              buttonClassName="w-full"
            >
              <Camera className="w-4 h-4 mr-2" />
              Télécharger des photos
            </ObjectUploader>
          </CardContent>
        </Card>

        {/* Observations */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg">Observations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              placeholder="Notez vos observations sur l'audit..."
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              rows={6}
              data-testid="input-observations"
            />
            <Button
              onClick={() => updateObservationsMutation.mutate(observations)}
              disabled={updateObservationsMutation.isPending}
              data-testid="button-save-observations"
            >
              Enregistrer les observations
            </Button>
          </CardContent>
        </Card>

        {/* Complete Audit */}
        {audit.statutAudit === "en_cours" && (
          <Card>
            <CardContent className="p-6">
              <Button
                className="w-full"
                size="lg"
                onClick={() => completeAuditMutation.mutate()}
                disabled={completeAuditMutation.isPending}
                data-testid="button-complete-audit"
              >
                <Check className="w-5 h-5 mr-2" />
                Terminer l'audit
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
