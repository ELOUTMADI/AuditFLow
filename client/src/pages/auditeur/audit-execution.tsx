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
import { MapPin, Camera, Navigation, Check, ArrowLeft, Save, Play } from "lucide-react";
import { ObjectUploader } from "@/components/ObjectUploader";
import { Link } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { useGPSStore } from "@/stores/gps-store";
import { MobileNav } from "@/components/auditeur/mobile-nav";

export default function AuditExecutionPage() {
  const [, params] = useRoute("/auditeur/audit/:id/execution");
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
    mutationFn: async ({ statutAudit, latitude, longitude, observations: obs, dateExecution }: {
      statutAudit: string;
      latitude?: number;
      longitude?: number;
      observations?: string;
      dateExecution?: Date;
    }) => {
      await apiRequest("PATCH", `/api/audits/${auditId}/status`, {
        statutAudit,
        latitude,
        longitude,
        observations: obs,
        dateExecution,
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
      await apiRequest("PATCH", `/api/auditeurs/me/audits/${auditId}`, {
        observations: obs,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/audits", auditId] });
      queryClient.invalidateQueries({ queryKey: ["/api/auditeurs/me/audits", auditId] });
      toast({
        title: "Observations enregistrées",
      });
    },
  });

  const completeAuditMutation = useMutation({
    mutationFn: async () => {
      await updateStatusMutation.mutateAsync({
        statutAudit: "realise",
        dateExecution: new Date(),
      });
    },
    onSuccess: () => {
      toast({
        title: "Audit terminé",
        description: "L'audit a été marqué comme réalisé",
      });
    },
  });

  const getCurrentPosition = (): Promise<{ latitude: number; longitude: number; accuracy: number; timestamp: number }> => {
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            timestamp: position.timestamp,
          });
        },
        reject,
        {
          enableHighAccuracy: true,
        }
      );
    });
  };

  const handleGetUploadParams = async (file: any) => {
    const response = await apiRequest("POST", "/api/objects/upload") as unknown as { uploadURL: string };
    return {
      method: "PUT" as const,
      url: response.uploadURL,
      fields: {},
      headers: {
        "Content-Type": file.type || "image/jpeg",
      },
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
      <div className="min-h-screen bg-background p-4 md:p-6 pb-20">
        <Skeleton className="h-96 w-full max-w-2xl mx-auto rounded-xl" />
      </div>
    );
  }

  if (!audit) {
    return (
      <div className="min-h-screen bg-background p-4 md:p-6 pb-20 flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="p-8 md:p-12 text-center">
            <p className="text-muted-foreground">Audit non trouvé</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="container mx-auto px-4 py-4 md:py-6 max-w-3xl">
        {/* Header */}
        <div className="mb-4 md:mb-6">
          <Link href={`/auditeur/audit/${auditId}`}>
            <Button variant="ghost" size="sm" className="mb-3 md:mb-4 -ml-2" data-testid="button-back">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Retour aux détails
            </Button>
          </Link>
          <div className="flex items-start justify-between gap-3 mb-2">
            <div className="flex-1 min-w-0">
              <h1 className="text-xl md:text-2xl font-semibold mb-1">
                Exécution d'audit
              </h1>
              <p className="text-xs md:text-sm text-muted-foreground font-mono">
                {format(new Date(audit.dateAudit), "dd MMM yyyy 'à' HH:mm", { locale: fr })}
              </p>
            </div>
            <Badge className={
              audit.statutAudit === "planifie"
                ? "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
                : "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200"
            }>
              {audit.statutAudit === "planifie" ? "Planifié" : "En cours"}
            </Badge>
          </div>
        </div>

        {/* GPS Tracking Toggle */}
        <Card className="mb-4 md:mb-6">
          <CardContent className="p-4 md:p-6">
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
                    {isTracking ? "Position enregistrée" : "Désactivé"}
                  </p>
                  {currentPosition && (
                    <p className="text-[10px] md:text-xs text-muted-foreground font-mono mt-1 truncate">
                      {currentPosition.latitude.toFixed(6)}, {currentPosition.longitude.toFixed(6)}
                    </p>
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
                {isTracking ? "Stop" : "Activer"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Start Audit Button */}
        {audit.statutAudit === "planifie" && (
          <Card className="mb-4 md:mb-6 border-primary/20 bg-primary/5">
            <CardContent className="p-4 md:p-6">
              <Button
                className="w-full h-auto py-3 md:py-4"
                size="lg"
                onClick={() => startAuditMutation.mutate()}
                disabled={startAuditMutation.isPending}
                data-testid="button-start-audit"
              >
                <Play className="w-5 h-5 mr-2" />
                <span className="text-sm md:text-base">Démarrer l'audit</span>
              </Button>
              <p className="text-xs text-center text-muted-foreground mt-2">
                Votre position GPS sera capturée automatiquement
              </p>
            </CardContent>
          </Card>
        )}

        {/* Photo Upload */}
        <Card className="mb-4 md:mb-6">
          <CardHeader className="p-4 md:p-6">
            <CardTitle className="text-base md:text-lg flex items-center gap-2">
              <Camera className="w-5 h-5" />
              Photos (1-10 JPEG)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0 md:p-6 md:pt-0">
            <ObjectUploader
              maxNumberOfFiles={10}
              onGetUploadParameters={handleGetUploadParams}
              onComplete={handleUploadComplete}
              variant="outline"
              buttonClassName="w-full h-auto py-3"
            >
              <Camera className="w-4 h-4 mr-2" />
              <span className="text-sm md:text-base">Ajouter des photos</span>
            </ObjectUploader>
          </CardContent>
        </Card>

        {/* Observations */}
        <Card className="mb-4 md:mb-6">
          <CardHeader className="p-4 md:p-6">
            <CardTitle className="text-base md:text-lg">Observations</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0 md:p-6 md:pt-0 space-y-3 md:space-y-4">
            <Textarea
              placeholder="Notez vos observations sur l'audit..."
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              rows={5}
              className="resize-none text-sm md:text-base"
              data-testid="input-observations"
            />
            <Button
              onClick={() => updateObservationsMutation.mutate(observations)}
              disabled={updateObservationsMutation.isPending}
              className="w-full md:w-auto"
              data-testid="button-save-observations"
            >
              <Save className="w-4 h-4 mr-2" />
              Enregistrer
            </Button>
          </CardContent>
        </Card>

        {/* Complete Audit */}
        {audit.statutAudit === "en_cours" && (
          <Card className="border-green-200 dark:border-green-900 bg-green-50/50 dark:bg-green-950/20">
            <CardContent className="p-4 md:p-6">
              <Button
                className="w-full h-auto py-3 md:py-4 bg-green-600 hover:bg-green-700"
                size="lg"
                onClick={() => completeAuditMutation.mutate()}
                disabled={completeAuditMutation.isPending}
                data-testid="button-complete-audit"
              >
                <Check className="w-5 h-5 mr-2" />
                <span className="text-sm md:text-base font-semibold">Terminer l'audit</span>
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
      
      <MobileNav />
    </div>
  );
}
