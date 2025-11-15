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
import { useGPSStore } from "@/stores/gps-store";

export default function AuditExecutionPage() {
  const [, params] = useRoute("/auditeur/audit/:id");
  const auditId = params?.id;
  const [observations, setObservations] = useState("");
  const { toast } = useToast();
  const { isTracking, currentPosition, toggleTracking, error: gpsError } = useGPSStore();

  const { data: audit, isLoading } = useQuery<Audit>({
    queryKey: ["/api/audits", auditId],
    enabled: !!auditId,
  });

  useEffect(() => {
    if (audit?.observations) {
      setObservations(audit.observations);
    }
  }, [audit]);

  useEffect(() => {
    if (gpsError) {
      toast({
        title: "Erreur GPS",
        description: gpsError,
        variant: "destructive",
      });
    }
  }, [gpsError, toast]);

  const updateStatusMutation = useMutation({
    mutationFn: async ({ statutAudit, latitude, longitude, observations: obs }: {
      statutAudit: string;
      latitude?: number;
      longitude?: number;
      observations?: string;
    }) => {
      await apiRequest("PATCH", `/api/audits/${auditId}/status`, {
        statutAudit,
        latitude,
        longitude,
        observations: obs,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/audits", auditId] });
      queryClient.invalidateQueries({ queryKey: ["/api/auditeurs/me/audits"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      toast({
        title: "Statut mis à jour",
      });
    },
  });

  const startAuditMutation = useMutation({
    mutationFn: async () => {
      let position = currentPosition;
      
      if (!position) {
        try {
          position = await getCurrentPosition();
        } catch (error) {
          throw new Error("Impossible d'obtenir votre position GPS. Veuillez vérifier que la géolocalisation est activée.");
        }
      }
      
      if (!position) {
        throw new Error("Position GPS non disponible");
      }
      
      await apiRequest("PATCH", `/api/audits/${auditId}/status`, {
        statutAudit: "en_cours",
        latitude: position.latitude,
        longitude: position.longitude,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/audits", auditId] });
      queryClient.invalidateQueries({ queryKey: ["/api/auditeurs/me/audits"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      toast({
        title: "Audit démarré",
        description: "Votre position GPS a été enregistrée",
      });
    },
    onError: (error) => {
      toast({
        title: "Erreur",
        description: error instanceof Error ? error.message : "Impossible de démarrer l'audit",
        variant: "destructive",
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
      await updateStatusMutation.mutateAsync({
        statutAudit: "realise",
      });
    },
    onSuccess: () => {
      toast({
        title: "Audit terminé",
        description: "L'audit a été marqué comme réalisé",
      });
    },
  });

  const getCurrentPosition = (): Promise<{ latitude: number; longitude: number }> => {
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        },
        reject,
        {
          enableHighAccuracy: true,
        }
      );
    });
  };

  const handleGetUploadParams = async () => {
    const response = await apiRequest("POST", "/api/objects/upload") as unknown as { uploadURL: string };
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
        latitude: position.latitude.toString(),
        longitude: position.longitude.toString(),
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
                  isTracking
                    ? "bg-green-100 dark:bg-green-900"
                    : "bg-gray-100 dark:bg-gray-800"
                }`}>
                  <Navigation className={`w-6 h-6 ${
                    isTracking ? "text-green-600" : "text-gray-400"
                  }`} />
                </div>
                <div>
                  <h3 className="font-semibold">Suivi GPS</h3>
                  <p className="text-sm text-muted-foreground">
                    {isTracking ? "Activé - Position en cours d'enregistrement" : "Désactivé"}
                  </p>
                  {currentPosition && (
                    <p className="text-xs text-muted-foreground font-mono mt-1">
                      {currentPosition.latitude.toFixed(6)}, {currentPosition.longitude.toFixed(6)}
                    </p>
                  )}
                </div>
              </div>
              <Button
                variant={isTracking ? "destructive" : "default"}
                onClick={toggleTracking}
                data-testid="button-toggle-gps"
              >
                {isTracking ? "Désactiver" : "Activer"}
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
