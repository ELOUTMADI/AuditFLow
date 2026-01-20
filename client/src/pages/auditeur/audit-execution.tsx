import { useState, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Audit } from "@shared/schema";
import { Camera, Check, Save, CheckCircle2, X } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { ObjectUploader } from "@/components/ObjectUploader";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { useGPSStore } from "@/stores/gps-store";
import { MobileNav } from "@/components/auditeur/mobile-nav";
import { AuditeurHeader } from "@/components/auditeur/auditeur-header";

export default function AuditExecutionPage() {
  const [, params] = useRoute("/auditeur/audit/:id/execution");
  const [, navigate] = useLocation();
  const auditId = params?.id;
  const [observations, setObservations] = useState("");
  const [typeObservation, setTypeObservation] = useState<string>("");
  const [noteObservation, setNoteObservation] = useState<string>("");
  const [rapportDeclare, setRapportDeclare] = useState<"oui" | "non" | null>(null);
  const { toast } = useToast();
  const { currentPosition } = useGPSStore();

  const { data: audit, isLoading } = useQuery<Audit>({
    queryKey: ["/api/audits", auditId],
    enabled: !!auditId,
  });

  useEffect(() => {
    if (audit?.observations) {
      setObservations(audit.observations);
    }
  }, [audit]);
  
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
      await apiRequest("PATCH", `/api/auditeurs/me/audits/${auditId}`, {
        dateExecution: new Date().toISOString(),
        typeObservation: typeObservation || null,
        noteObservation: noteObservation || null,
        rapportDeclare: rapportDeclare || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/audits", auditId] });
      queryClient.invalidateQueries({ queryKey: ["/api/auditeurs/me/audits"] });
      toast({
        title: "Audit terminé",
        description: "L'audit a été marqué comme réalisé",
      });
      // Rediriger vers l'accueil après avoir terminé
      navigate("/auditeur");
    },
    onError: (error) => {
      toast({
        title: "Erreur",
        description: error instanceof Error ? error.message : "Impossible de terminer l'audit",
        variant: "destructive",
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
    const response = await apiRequest("POST", "/api/objects/upload");
    const data = await response.json() as { uploadURL: string };
    return {
      method: "PUT" as const,
      url: data.uploadURL,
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
      // Extract clean URL without query parameters
      const fullUrl = new URL(file.uploadURL);
      const cleanUrl = fullUrl.origin + fullUrl.pathname;
      await apiRequest("POST", `/api/audits/${auditId}/photos`, {
        lienPhoto: cleanUrl,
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
      <div className="min-h-screen bg-muted/30 pb-24">
        <AuditeurHeader title="Chargement..." backHref="/auditeur" />
        <div className="container mx-auto px-4 py-4 md:py-6 max-w-3xl">
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
        <MobileNav />
      </div>
    );
  }

  if (!audit) {
    return (
      <div className="min-h-screen bg-muted/30 pb-24">
        <AuditeurHeader title="Erreur" backHref="/auditeur" />
        <div className="container mx-auto px-4 py-4 md:py-6 max-w-3xl flex items-center justify-center">
          <Card className="max-w-md">
            <CardContent className="p-8 md:p-12 text-center">
              <p className="text-muted-foreground">Audit non trouvé</p>
            </CardContent>
          </Card>
        </div>
        <MobileNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/30 pb-24">
      <AuditeurHeader
        title="Exécution d'audit"
        subtitle={format(new Date(audit.dateAudit), "dd MMM yyyy 'à' HH:mm", { locale: fr })}
        backHref={`/auditeur/audit/${auditId}`}
        rightSlot={
          <Badge className={
            audit.dateExecution
              ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
              : "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200"
          }>
            {audit.dateExecution ? "Réalisé" : "En cours"}
          </Badge>
        }
      />

      <div className="container mx-auto px-4 py-4 md:py-6 max-w-3xl">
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
        {!audit.dateExecution && (
          <Card className="border-green-200 dark:border-green-900 bg-green-50/50 dark:bg-green-950/20">
            <CardContent className="p-4 md:p-6 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="typeObservation" className="text-sm font-medium">
                  Type d'observation *
                </Label>
                <Select
                  value={typeObservation}
                  onValueChange={setTypeObservation}
                >
                  <SelectTrigger 
                    id="typeObservation"
                    className="w-full"
                    data-testid="select-type-observation"
                  >
                    <SelectValue placeholder="Sélectionner le type d'observation" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="AucunNC">Aucun Non-conformité (NC) - 30 jours</SelectItem>
                    <SelectItem value="InobservationNCMineure">Inobservation ou NC mineure - 20 jours</SelectItem>
                    <SelectItem value="IrregulariteInfraction">Irrégularité / Infraction - 4 jours</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Délai pour déclarer le rapport dans la base externe
                </p>
              </div>

              {/* Note explicative - toujours visible quand type sélectionné */}
              {typeObservation && typeObservation.length > 0 && (
                <div className="space-y-2 p-3 bg-amber-50 dark:bg-amber-950/30 rounded-md border border-amber-200 dark:border-amber-800">
                  <Label htmlFor="noteObservation" className="text-sm font-medium text-amber-800 dark:text-amber-200">
                    Note explicative *
                  </Label>
                  <Textarea
                    id="noteObservation"
                    placeholder="Expliquez le type d'observation sélectionné..."
                    value={noteObservation}
                    onChange={(e) => setNoteObservation(e.target.value)}
                    rows={3}
                    className="resize-none text-sm bg-white dark:bg-gray-900"
                    data-testid="input-note-observation"
                  />
                  <p className="text-xs text-amber-700 dark:text-amber-300">
                    Cette note est obligatoire pour justifier le type d'observation choisi
                  </p>
                </div>
              )}

              {/* Section déclaration du rapport */}
              <div className="space-y-3 pt-4 border-t">
                <Label className="text-sm font-medium">
                  Rapport inséré dans la base externe ? *
                </Label>
                <div className="flex gap-3">
                  <Button
                    type="button"
                    variant={rapportDeclare === "oui" ? "default" : "outline"}
                    className={`flex-1 h-12 text-base ${
                      rapportDeclare === "oui" 
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white" 
                        : ""
                    }`}
                    onClick={() => setRapportDeclare("oui")}
                    data-testid="button-rapport-oui"
                  >
                    <CheckCircle2 className="w-5 h-5 mr-2" />
                    OUI
                  </Button>
                  <Button
                    type="button"
                    variant={rapportDeclare === "non" ? "default" : "outline"}
                    className={`flex-1 h-12 text-base ${
                      rapportDeclare === "non" 
                        ? "bg-red-600 hover:bg-red-700 text-white" 
                        : ""
                    }`}
                    onClick={() => setRapportDeclare("non")}
                    data-testid="button-rapport-non"
                  >
                    <X className="w-5 h-5 mr-2" />
                    NON
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Indiquez si vous avez déjà inséré le rapport dans la base externe
                </p>
              </div>

              <Button
                className="w-full h-auto py-3 md:py-4 bg-green-600 hover:bg-green-700"
                size="lg"
                onClick={() => completeAuditMutation.mutate()}
                disabled={completeAuditMutation.isPending || !typeObservation || !rapportDeclare || !noteObservation.trim()}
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
