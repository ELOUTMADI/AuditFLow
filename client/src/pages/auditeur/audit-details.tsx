import { useState, useEffect } from "react";
import { useRoute, Link, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { ObjectUploader } from "@/components/ObjectUploader";
import { useGPSStore } from "@/stores/gps-store";
import { 
  Calendar, 
  MapPin, 
  Building2, 
  Phone, 
  Mail, 
  FileText,
  User,
  Clock,
  CheckCircle2,
  AlertCircle,
  Play,
  ClipboardList,
  FlaskConical,
  TestTube,
  Package,
  Hash,
  Save,
  Edit2,
  ChevronRight,
  Navigation,
  Shield,
  Timer,
  AlertTriangle,
  X,
  ArrowLeft,
  Check,
  Camera
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { differenceInDays, differenceInHours } from "date-fns";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { MobileNav } from "@/components/auditeur/mobile-nav";
import { AuditeurHeader } from "@/components/auditeur/auditeur-header";
import type { Audit, Operateur, SiteAudit, TypeAudit, Auditeur, Review } from "@shared/schema";

type AuditWithDetails = Audit & {
  operateur?: Omit<Operateur, 'statutPaiement' | 'montantTotal' | 'montantPaye'>;
  site?: SiteAudit | null;
  typeAudit?: TypeAudit | null;
  auditeurs?: Auditeur[];
};

const translateRiskLevel = (level: string) => {
  const translations: Record<string, string> = {
    "low": "Faible",
    "medium": "Moyen",
    "high": "Élevé",
    "pas encore affecté": "N/A",
  };
  return translations[level.toLowerCase()] || level;
};

const getActivityLabel = (code: string) => {
  const activities: Record<string, string> = {
    "A": "Production végétale",
    "B": "Production animale",
    "C": "Aquaculture",
    "D": "Produits transformés alimentation humaine",
    "E": "Produits transformés alimentation animale",
    "F": "Matériel de reproduction végétive",
  };
  return activities[code] || code;
};

export default function AuditDetailsPage() {
  const [, params] = useRoute("/auditeur/audit/:id");
  const [, navigate] = useLocation();
  const auditId = params?.id;
  const { toast } = useToast();
  const { currentPosition } = useGPSStore();

  const [isEditingSampling, setIsEditingSampling] = useState(false);
  const [isEditingDetails, setIsEditingDetails] = useState(false);
  const [isEditingAuditInfo, setIsEditingAuditInfo] = useState(false);
  const [samplingData, setSamplingData] = useState({
    echantillonnage: "",
    nombreEchantillons: "",
    produit: "",
    laboratoire: "",
    substanceRecherche: "",
    multiresidue: "",
    dateEchantillonnage: "",
    typeEchantillon: "",
  });
  const [auditInfoData, setAuditInfoData] = useState({
    simple: "",
    numberOfSamples: "",
    product: "",
    laboratory: "",
  });

  // Execution states
  const [observations, setObservations] = useState("");
  const [typeObservation, setTypeObservation] = useState<string>("");
  const [rapportDeclare, setRapportDeclare] = useState<"oui" | "non" | null>(null);
  
  // Edit details states for completed audits
  const [editTypeObservation, setEditTypeObservation] = useState<string>("");
  const [editRapportDeclare, setEditRapportDeclare] = useState<"oui" | "non" | null>(null);
  const [editObservations, setEditObservations] = useState("");

  const { data: auditDetails, isLoading, error } = useQuery<AuditWithDetails>({
    queryKey: ["/api/auditeurs/me/audits", auditId],
    enabled: !!auditId,
  });

  const { data: review } = useQuery<Review>({
    queryKey: ["/api/auditeurs/me/audits", auditId, "review"],
    enabled: !!auditId && !!auditDetails?.dateExecution,
  });

  // Initialize observations from audit data
  useEffect(() => {
    if (auditDetails?.observations) {
      setObservations(auditDetails.observations);
    }
  }, [auditDetails]);

  const declareReportMutation = useMutation({
    mutationFn: async (data: { rapportDeclare?: "oui" | "non"; typeObservation?: string }) => {
      return await apiRequest("PATCH", `/api/auditeurs/me/audits/${auditId}/declare-report`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auditeurs/me/audits", auditId, "review"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auditeurs/me/audits", auditId] });
      toast({
        title: "Succès",
        description: "Les informations ont été mises à jour",
      });
      setIsEditingDetails(false);
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de modifier les informations",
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
        rapportDeclare: rapportDeclare || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auditeurs/me/audits", auditId] });
      queryClient.invalidateQueries({ queryKey: ["/api/auditeurs/me/audits"] });
      toast({
        title: "Audit terminé",
        description: "L'audit a été marqué comme réalisé",
      });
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
        { enableHighAccuracy: true }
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

  const saveSamplingMutation = useMutation({
    mutationFn: async (data: typeof samplingData) => {
      const payload: Record<string, any> = {};
      
      if (data.echantillonnage.trim()) {
        payload.echantillonnage = data.echantillonnage.trim();
      }
      if (data.nombreEchantillons.trim()) {
        const parsed = parseInt(data.nombreEchantillons, 10);
        if (!isNaN(parsed) && parsed >= 0) {
          payload.nombreEchantillons = parsed;
        }
      }
      if (data.produit.trim()) {
        payload.produit = data.produit.trim();
      }
      if (data.laboratoire) {
        payload.laboratoire = data.laboratoire;
      }
      if (data.substanceRecherche.trim()) {
        payload.substanceRecherche = data.substanceRecherche.trim();
      }
      if (data.multiresidue) {
        payload.multiresidue = data.multiresidue;
      }
      if (data.dateEchantillonnage) {
        payload.dateEchantillonnage = data.dateEchantillonnage;
      }
      if (data.typeEchantillon) {
        payload.typeEchantillon = data.typeEchantillon;
      }

      return await apiRequest("PATCH", `/api/auditeurs/me/audits/${auditId}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auditeurs/me/audits", auditId] });
      toast({
        title: "Succès",
        description: "Les informations d'échantillonnage ont été enregistrées",
      });
      setIsEditingSampling(false);
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible d'enregistrer les informations",
        variant: "destructive",
      });
    },
  });

  const initSamplingForm = () => {
    if (auditDetails) {
      setSamplingData({
        echantillonnage: auditDetails.echantillonnage || "",
        nombreEchantillons: auditDetails.nombreEchantillons?.toString() || "",
        produit: auditDetails.produit || "",
        laboratoire: auditDetails.laboratoire || "",
        substanceRecherche: auditDetails.substanceRecherche || "",
        multiresidue: auditDetails.multiresidue || "",
        dateEchantillonnage: auditDetails.dateEchantillonnage 
          ? new Date(auditDetails.dateEchantillonnage).toISOString().slice(0, 10) 
          : "",
        typeEchantillon: auditDetails.typeEchantillon || "",
      });
    }
    setIsEditingSampling(true);
  };

  const handleSaveSampling = () => {
    saveSamplingMutation.mutate(samplingData);
  };

  const handleCancelSampling = () => {
    if (auditDetails) {
      setSamplingData({
        echantillonnage: auditDetails.echantillonnage || "",
        nombreEchantillons: auditDetails.nombreEchantillons?.toString() || "",
        produit: auditDetails.produit || "",
        laboratoire: auditDetails.laboratoire || "",
        substanceRecherche: auditDetails.substanceRecherche || "",
        multiresidue: auditDetails.multiresidue || "",
        dateEchantillonnage: auditDetails.dateEchantillonnage 
          ? new Date(auditDetails.dateEchantillonnage).toISOString().slice(0, 10) 
          : "",
        typeEchantillon: auditDetails.typeEchantillon || "",
      });
    }
    setIsEditingSampling(false);
  };

  // Audit info mutations
  const saveAuditInfoMutation = useMutation({
    mutationFn: async (data: typeof auditInfoData) => {
      const payload: Record<string, any> = {};
      
      if (data.simple.trim()) {
        payload.simple = data.simple.trim();
      }
      if (data.numberOfSamples.trim()) {
        payload.numberOfSamples = data.numberOfSamples.trim();
      }
      if (data.product.trim()) {
        payload.product = data.product.trim();
      }
      if (data.laboratory.trim()) {
        payload.laboratory = data.laboratory.trim();
      }

      return await apiRequest("PATCH", `/api/auditeurs/me/audits/${auditId}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auditeurs/me/audits", auditId] });
      toast({
        title: "Succès",
        description: "Les informations ont été enregistrées",
      });
      setIsEditingAuditInfo(false);
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible d'enregistrer les informations",
        variant: "destructive",
      });
    },
  });

  const initAuditInfoForm = () => {
    if (auditDetails) {
      setAuditInfoData({
        simple: (auditDetails as any).simple || "",
        numberOfSamples: (auditDetails as any).numberOfSamples || "",
        product: (auditDetails as any).product || "",
        laboratory: (auditDetails as any).laboratory || "",
      });
    }
    setIsEditingAuditInfo(true);
  };

  const handleSaveAuditInfo = () => {
    saveAuditInfoMutation.mutate(auditInfoData);
  };

  const handleCancelAuditInfo = () => {
    if (auditDetails) {
      setAuditInfoData({
        simple: (auditDetails as any).simple || "",
        numberOfSamples: (auditDetails as any).numberOfSamples || "",
        product: (auditDetails as any).product || "",
        laboratory: (auditDetails as any).laboratory || "",
      });
    }
    setIsEditingAuditInfo(false);
  };

  const getStatusConfig = (statut: string) => {
    const configs: Record<string, { label: string; className: string }> = {
      "new operator": { label: "Nouvel Op.", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300" },
      "variation": { label: "Variation", className: "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300" },
      "phase de surveillance": { label: "Surveillance", className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300" },
      "investigation": { label: "Investigation", className: "bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300" },
    };
    return configs[statut] || { label: statut, className: "bg-gray-100 text-gray-700" };
  };

  const getRiskConfig = (level: string) => {
    const configs: Record<string, { className: string; bgClass: string }> = {
      "low": { className: "text-emerald-600", bgClass: "bg-emerald-100 dark:bg-emerald-900/30" },
      "medium": { className: "text-amber-600", bgClass: "bg-amber-100 dark:bg-amber-900/30" },
      "high": { className: "text-red-600", bgClass: "bg-red-100 dark:bg-red-900/30" },
      "pas encore affecté": { className: "text-gray-500", bgClass: "bg-gray-100 dark:bg-gray-800" },
    };
    return configs[level.toLowerCase()] || configs["pas encore affecté"];
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background pb-20">
        <div className="border-b bg-background sticky top-0 z-10">
          <div className="flex items-center gap-3 p-4">
            <Skeleton className="h-8 w-8 rounded" />
            <Skeleton className="h-6 w-32" />
          </div>
        </div>
        <div className="p-4 space-y-3">
          <Skeleton className="h-24 w-full rounded-lg" />
          <Skeleton className="h-12 w-full rounded-lg" />
          <Skeleton className="h-48 w-full rounded-lg" />
        </div>
        <MobileNav />
      </div>
    );
  }

  if (error || !auditDetails) {
    return (
      <div className="min-h-screen bg-background pb-20 flex items-center justify-center">
        <Card className="max-w-sm mx-4">
          <CardContent className="p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-3">
              <AlertCircle className="w-6 h-6 text-destructive" />
            </div>
            <h3 className="font-semibold mb-2">Audit non trouvé</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Cet audit n'existe pas ou vous n'y avez pas accès.
            </p>
            <Link href="/auditeur">
              <Button size="sm" data-testid="button-back-home">Retour</Button>
            </Link>
          </CardContent>
        </Card>
        <MobileNav />
      </div>
    );
  }

  const statusConfig = getStatusConfig(auditDetails.statutAudit);
  const riskConfig = getRiskConfig(auditDetails.operateur?.riskLevel || "pas encore affecté");
  const isCompleted = !!auditDetails.dateExecution;

  const getDeadlineInfo = () => {
    if (!review || !review.dateLimiteDeclarationRapport) return null;
    
    const now = new Date();
    const deadline = new Date(review.dateLimiteDeclarationRapport);
    const daysLeft = differenceInDays(deadline, now);
    const hoursLeft = differenceInHours(deadline, now);
    
    if (review.rapportDeclare === "oui") {
      const dateDeclaration = review.dateDeclarationRapport 
        ? format(new Date(review.dateDeclarationRapport), "d MMM yyyy", { locale: fr })
        : "";
      return { 
        status: "done", 
        text: dateDeclaration ? `Déclaré le ${dateDeclaration}` : "Déclaré", 
        color: "text-emerald-600" 
      };
    }
    if (daysLeft < 0) {
      return { status: "late", text: "En retard", color: "text-red-600" };
    }
    if (daysLeft === 0) {
      return { status: "urgent", text: `${hoursLeft}h restantes`, color: "text-orange-600" };
    }
    return { status: "pending", text: `${daysLeft}j restants`, color: "text-amber-600" };
  };

  const deadlineInfo = getDeadlineInfo();

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="max-w-2xl mx-auto">
        <AuditeurHeader
          title={auditDetails.code || "Audit"}
          subtitle={auditDetails.operateur?.nomOperateur || "Opérateur"}
          backHref="/auditeur"
          rightSlot={
            <Badge variant="outline" className={`text-xs ${statusConfig.className}`}>
              {statusConfig.label}
            </Badge>
          }
        />

      {/* Main Content */}
      <div className="p-3 space-y-3">
        {/* Summary Row */}
        <div className="grid grid-cols-4 gap-2">
          <div className="bg-muted/50 rounded-lg p-2 text-center">
            <Calendar className="w-4 h-4 mx-auto mb-1 text-muted-foreground" />
            <p className="text-[10px] text-muted-foreground">Date</p>
            <p className="text-xs font-medium" data-testid="text-date-audit">
              {format(new Date(auditDetails.dateAudit), "dd/MM/yy", { locale: fr })}
            </p>
          </div>
          <div className="bg-muted/50 rounded-lg p-2 text-center">
            <ClipboardList className="w-4 h-4 mx-auto mb-1 text-muted-foreground" />
            <p className="text-[10px] text-muted-foreground">Visite</p>
            <p className="text-xs font-medium" data-testid="text-type-visite">
              {auditDetails.typeVisite === "A" ? "Annoncée" : "Non ann."}
            </p>
          </div>
          <div className="bg-muted/50 rounded-lg p-2 text-center">
            <TestTube className="w-4 h-4 mx-auto mb-1 text-muted-foreground" />
            <p className="text-[10px] text-muted-foreground">Échant.</p>
            <p className="text-xs font-medium" data-testid="text-echantillons">
              {auditDetails.nombreEchantillons || 0}
            </p>
          </div>
          <div className={`rounded-lg p-2 text-center ${riskConfig.bgClass}`}>
            <Shield className={`w-4 h-4 mx-auto mb-1 ${riskConfig.className}`} />
            <p className="text-[10px] text-muted-foreground">Risque</p>
            <p className={`text-xs font-medium ${riskConfig.className}`} data-testid="text-risk">
              {translateRiskLevel(auditDetails.operateur?.riskLevel || "N/A")}
            </p>
          </div>
        </div>

        {/* Declaration Banner - Compact inline version */}
        {isCompleted && review && (
          <div className={`rounded-lg p-3 flex items-center justify-between gap-3 ${
            review.rapportDeclare === "oui"
              ? "bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800"
              : deadlineInfo?.status === "late"
                ? "bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800"
                : "bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800"
          }`} data-testid="banner-declaration">
            <div className="flex items-center gap-2">
              {review.rapportDeclare === "oui" ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              ) : deadlineInfo?.status === "late" ? (
                <AlertTriangle className="w-5 h-5 text-red-600" />
              ) : (
                <Timer className="w-5 h-5 text-amber-600" />
              )}
              <div>
                <p className="text-sm font-medium">Rapport externe</p>
                <p className={`text-xs ${deadlineInfo?.color || "text-muted-foreground"}`}>
                  {deadlineInfo?.text}
                </p>
              </div>
            </div>
            
            {review.rapportDeclare === "oui" ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setEditTypeObservation(review.typeObservation || "");
                  setEditRapportDeclare(review.rapportDeclare as "oui" | "non" || null);
                  setEditObservations(auditDetails.observations || "");
                  setIsEditingDetails(true);
                }}
                disabled={declareReportMutation.isPending}
                className="h-8"
                data-testid="button-edit-details"
              >
                {declareReportMutation.isPending ? "..." : "Modifier"}
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={() => declareReportMutation.mutate({ rapportDeclare: "oui" })}
                disabled={declareReportMutation.isPending}
                className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white"
                data-testid="button-declare-inline"
              >
                {declareReportMutation.isPending ? (
                  "..."
                ) : (
                  <>
                    <Check className="w-3 h-3 mr-1" />
                    Déclarer
                  </>
                )}
              </Button>
            )}
          </div>
        )}

        {/* Tabbed Content */}
        <Tabs defaultValue={isCompleted ? "details" : "execution"} className="w-full">
          <TabsList className={`w-full grid h-9 ${isCompleted ? "grid-cols-3" : "grid-cols-4"}`}>
            {!isCompleted && (
              <TabsTrigger value="execution" className="text-xs" data-testid="tab-execution">
                <Play className="w-3 h-3 mr-1" />
                Exécution
              </TabsTrigger>
            )}
            <TabsTrigger value="details" className="text-xs" data-testid="tab-details">Détails</TabsTrigger>
            <TabsTrigger value="operateur" className="text-xs" data-testid="tab-operateur">Opérateur</TabsTrigger>
            <TabsTrigger value="echantillons" className="text-xs" data-testid="tab-echantillons">Échantillons</TabsTrigger>
          </TabsList>

          {/* Execution Tab */}
          {!isCompleted && (
            <TabsContent value="execution" className="mt-3 space-y-3">
              {/* Photo Upload */}
              <Card>
                <CardHeader className="p-3 pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Camera className="w-4 h-4" />
                    Photos (1-10 JPEG)
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-3 pt-0">
                  <ObjectUploader
                    maxNumberOfFiles={10}
                    onGetUploadParameters={handleGetUploadParams}
                    onComplete={handleUploadComplete}
                    variant="outline"
                    buttonClassName="w-full h-10"
                  >
                    <Camera className="w-4 h-4 mr-2" />
                    <span className="text-sm">Ajouter des photos</span>
                  </ObjectUploader>
                </CardContent>
              </Card>

              {/* Observations */}
              <Card>
                <CardHeader className="p-3 pb-2">
                  <CardTitle className="text-sm">Observations</CardTitle>
                </CardHeader>
                <CardContent className="p-3 pt-0 space-y-2">
                  <Textarea
                    placeholder="Notez vos observations sur l'audit..."
                    value={observations}
                    onChange={(e) => setObservations(e.target.value)}
                    rows={3}
                    className="resize-none text-sm"
                    data-testid="input-observations"
                  />
                  <Button
                    size="sm"
                    onClick={() => updateObservationsMutation.mutate(observations)}
                    disabled={updateObservationsMutation.isPending}
                    data-testid="button-save-observations"
                  >
                    <Save className="w-3 h-3 mr-1" />
                    Enregistrer
                  </Button>
                </CardContent>
              </Card>

              {/* Complete Audit */}
              <Card className="border-green-200 dark:border-green-900 bg-green-50/50 dark:bg-green-950/20">
                <CardContent className="p-3 space-y-3">
                  <div className="space-y-2">
                    <Label htmlFor="typeObservation" className="text-xs font-medium">
                      Type d'observation *
                    </Label>
                    <Select value={typeObservation} onValueChange={setTypeObservation}>
                      <SelectTrigger id="typeObservation" className="h-9" data-testid="select-type-observation">
                        <SelectValue placeholder="Sélectionner le type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="AucunNC">Aucun Non-conformité (NC) - 30j</SelectItem>
                        <SelectItem value="InobservationNCMineure">Inobservation ou NC mineure - 20j</SelectItem>
                        <SelectItem value="IrregulariteInfraction">Irrégularité / Infraction - 4j</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2 pt-2 border-t">
                    <Label className="text-xs font-medium">
                      Rapport inséré dans la base externe ? *
                    </Label>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={rapportDeclare === "oui" ? "default" : "outline"}
                        className={`flex-1 ${
                          rapportDeclare === "oui" ? "bg-emerald-600 hover:bg-emerald-700 text-white" : ""
                        }`}
                        onClick={() => setRapportDeclare("oui")}
                        data-testid="button-rapport-oui"
                      >
                        <CheckCircle2 className="w-4 h-4 mr-1" />
                        OUI
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={rapportDeclare === "non" ? "default" : "outline"}
                        className={`flex-1 ${
                          rapportDeclare === "non" ? "bg-red-600 hover:bg-red-700 text-white" : ""
                        }`}
                        onClick={() => setRapportDeclare("non")}
                        data-testid="button-rapport-non"
                      >
                        <X className="w-4 h-4 mr-1" />
                        NON
                      </Button>
                    </div>
                  </div>

                  <Button
                    className="w-full h-10 bg-green-600 hover:bg-green-700"
                    onClick={() => completeAuditMutation.mutate()}
                    disabled={completeAuditMutation.isPending || !typeObservation || !rapportDeclare}
                    data-testid="button-complete-audit"
                  >
                    <Check className="w-4 h-4 mr-2" />
                    <span className="text-sm font-semibold">Terminer l'audit</span>
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>
          )}

          {/* Details Tab */}
          <TabsContent value="details" className="mt-3 space-y-3">
            {isEditingDetails && isCompleted ? (
              <Card className="border-blue-200 dark:border-blue-800">
                <CardHeader className="p-3 pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Edit2 className="w-4 h-4" />
                    Modifier les informations
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-3 pt-0 space-y-4">
                  <div className="space-y-2">
                    <Label className="text-xs">Type d'observation</Label>
                    <Select
                      value={editTypeObservation}
                      onValueChange={setEditTypeObservation}
                    >
                      <SelectTrigger className="h-9 text-sm" data-testid="select-edit-type-observation">
                        <SelectValue placeholder="Sélectionner le type d'observation" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="AucunNC">Aucun Non-conformité (NC) - 30 jours</SelectItem>
                        <SelectItem value="InobservationNCMineure">Inobservation ou NC mineure - 20 jours</SelectItem>
                        <SelectItem value="IrregulariteInfraction">Irrégularité / Infraction - 4 jours</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs">Rapport inséré dans la base externe ?</Label>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={editRapportDeclare === "oui" ? "default" : "outline"}
                        className={`flex-1 ${
                          editRapportDeclare === "oui" ? "bg-emerald-600 hover:bg-emerald-700 text-white" : ""
                        }`}
                        onClick={() => setEditRapportDeclare("oui")}
                        data-testid="button-edit-rapport-oui"
                      >
                        <CheckCircle2 className="w-4 h-4 mr-1" />
                        OUI
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={editRapportDeclare === "non" ? "default" : "outline"}
                        className={`flex-1 ${
                          editRapportDeclare === "non" ? "bg-red-600 hover:bg-red-700 text-white" : ""
                        }`}
                        onClick={() => setEditRapportDeclare("non")}
                        data-testid="button-edit-rapport-non"
                      >
                        <X className="w-4 h-4 mr-1" />
                        NON
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs">Observations</Label>
                    <Textarea
                      value={editObservations}
                      onChange={(e) => setEditObservations(e.target.value)}
                      rows={3}
                      className="text-sm resize-none"
                      placeholder="Observations sur l'audit..."
                      data-testid="input-edit-observations"
                    />
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => setIsEditingDetails(false)}
                    >
                      Annuler
                    </Button>
                    <Button
                      size="sm"
                      className="flex-1 bg-blue-600 hover:bg-blue-700"
                      disabled={declareReportMutation.isPending || updateObservationsMutation.isPending}
                      onClick={async () => {
                        if (editObservations !== auditDetails.observations) {
                          await updateObservationsMutation.mutateAsync(editObservations);
                        }
                        declareReportMutation.mutate({
                          rapportDeclare: editRapportDeclare || undefined,
                          typeObservation: editTypeObservation || undefined,
                        });
                      }}
                      data-testid="button-save-details"
                    >
                      {declareReportMutation.isPending || updateObservationsMutation.isPending ? (
                        "..."
                      ) : (
                        <>
                          <Save className="w-4 h-4 mr-1" />
                          Enregistrer
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="p-3 space-y-2">
                  <div className="flex justify-between items-center py-1.5 border-b">
                    <span className="text-xs text-muted-foreground">Type d'audit</span>
                    <span className="text-sm font-medium" data-testid="text-type-audit">
                      {auditDetails.typeAudit?.typeAudit || "-"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-1.5 border-b">
                    <span className="text-xs text-muted-foreground">Date prévue</span>
                    <span className="text-sm font-medium">
                      {format(new Date(auditDetails.dateAudit), "d MMMM yyyy", { locale: fr })}
                    </span>
                  </div>
                  {auditDetails.dateExecution && (
                    <div className="flex justify-between items-center py-1.5 border-b">
                      <span className="text-xs text-muted-foreground">Date exécution</span>
                      <span className="text-sm font-medium text-emerald-600">
                        {format(new Date(auditDetails.dateExecution), "d MMMM yyyy", { locale: fr })}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between items-center py-1.5 border-b">
                    <span className="text-xs text-muted-foreground">Type visite</span>
                    <span className="text-sm font-medium">
                      {auditDetails.typeVisite === "A" ? "Annoncée" : "Non annoncée"}
                    </span>
                  </div>
                  {auditDetails.sampling && (
                    <div className="flex justify-between items-center py-1.5 border-b">
                      <span className="text-xs text-muted-foreground">Sampling</span>
                      <span className="text-sm font-medium" data-testid="text-sampling">
                        {auditDetails.sampling}
                      </span>
                    </div>
                  )}
                  {auditDetails.observations && (
                    <div className="py-1.5 border-b">
                      <span className="text-xs text-muted-foreground block mb-1">Observations</span>
                      <p className="text-sm" data-testid="text-observations">{auditDetails.observations}</p>
                    </div>
                  )}
                  {review?.typeObservation && (
                    <div className="flex justify-between items-center py-1.5">
                      <span className="text-xs text-muted-foreground">Type observation</span>
                      <Badge variant="outline" className="text-xs">
                        {review.typeObservation}
                      </Badge>
                    </div>
                  )}
                  {isCompleted && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full mt-2"
                      onClick={() => {
                        setEditTypeObservation(review?.typeObservation || "");
                        setEditRapportDeclare(review?.rapportDeclare as "oui" | "non" || null);
                        setEditObservations(auditDetails.observations || "");
                        setIsEditingDetails(true);
                      }}
                      data-testid="button-edit-audit-info"
                    >
                      <Edit2 className="w-3 h-3 mr-1" />
                      Modifier les informations
                    </Button>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Site info */}
            {auditDetails.site && (
              <Card>
                <CardHeader className="p-3 pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <MapPin className="w-4 h-4" />
                    Site d'audit
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-3 pt-0 space-y-2">
                  <div className="flex justify-between items-center py-1.5 border-b">
                    <span className="text-xs text-muted-foreground">Nom</span>
                    <span className="text-sm font-medium" data-testid="text-site-nom">
                      {auditDetails.site.nomSite}
                    </span>
                  </div>
                  {auditDetails.site.province && (
                    <div className="flex justify-between items-center py-1.5 border-b">
                      <span className="text-xs text-muted-foreground">Province</span>
                      <span className="text-sm font-medium">{auditDetails.site.province}</span>
                    </div>
                  )}
                  {auditDetails.site.adresse && (
                    <div className="flex justify-between items-center py-1.5">
                      <span className="text-xs text-muted-foreground">Adresse</span>
                      <span className="text-sm font-medium">{auditDetails.site.adresse}</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Operator Tab */}
          <TabsContent value="operateur" className="mt-3 space-y-3">
            {auditDetails.operateur && (
              <Card>
                <CardHeader className="p-3 pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Building2 className="w-4 h-4" />
                    {auditDetails.operateur.nomOperateur}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-3 pt-0 space-y-2">
                  <div className="flex justify-between items-center py-1.5 border-b">
                    <span className="text-xs text-muted-foreground">Code</span>
                    <span className="text-sm font-mono" data-testid="text-code-operateur">
                      {auditDetails.operateur.code}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-1.5 border-b">
                    <span className="text-xs text-muted-foreground">Niveau risque</span>
                    <Badge variant="outline" className={`text-xs ${riskConfig.className}`}>
                      {translateRiskLevel(auditDetails.operateur.riskLevel)}
                    </Badge>
                  </div>
                  {auditDetails.operateur.activite && (
                    <div className="py-1.5 border-b">
                      <span className="text-xs text-muted-foreground block mb-1">Activité</span>
                      <Badge variant="secondary" className="text-[10px]">
                        {auditDetails.operateur.activite} - {getActivityLabel(auditDetails.operateur.activite)}
                      </Badge>
                    </div>
                  )}
                  {auditDetails.operateur.certificateProgramme && (
                    <div className="py-1.5 border-b">
                      <span className="text-xs text-muted-foreground block mb-1">Certification</span>
                      <Badge variant="outline" className="text-[10px]">
                        {auditDetails.operateur.certificateProgramme}
                      </Badge>
                    </div>
                  )}
                  {auditDetails.operateur.dateSignatureContrat && (
                    <div className="flex justify-between items-center py-1.5 border-b">
                      <span className="text-xs text-muted-foreground">Contract Start up date</span>
                      <span className="text-sm font-medium" data-testid="text-operateur-date-contrat">
                        {format(new Date(auditDetails.operateur.dateSignatureContrat), "d MMMM yyyy", { locale: fr })}
                      </span>
                    </div>
                  )}
                  {auditDetails.operateur.deliberationRequested && (
                    <div className="flex justify-between items-center py-1.5 border-b">
                      <span className="text-xs text-muted-foreground">Délibération demandée</span>
                      <Badge variant={auditDetails.operateur.deliberationRequested === "yes" ? "default" : "secondary"} className="text-xs" data-testid="badge-operateur-deliberation">
                        {auditDetails.operateur.deliberationRequested === "yes" ? "Oui" : "Non"}
                      </Badge>
                    </div>
                  )}
                  {auditDetails.operateur.adresse && (
                    <div className="py-1.5 border-b">
                      <span className="text-xs text-muted-foreground block mb-1">Adresse</span>
                      <span className="text-sm font-medium" data-testid="text-operateur-adresse">
                        {auditDetails.operateur.adresse}
                      </span>
                    </div>
                  )}
                  {auditDetails.operateur.city && (
                    <div className="flex justify-between items-center py-1.5 border-b">
                      <span className="text-xs text-muted-foreground">Ville</span>
                      <span className="text-sm font-medium" data-testid="text-operateur-ville">
                        {auditDetails.operateur.city}
                      </span>
                    </div>
                  )}
                  {auditDetails.operateur.telephone && (
                    <div className="flex justify-between items-center py-1.5 border-t">
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Phone className="w-3 h-3" /> Téléphone
                      </span>
                      <a href={`tel:${auditDetails.operateur.telephone}`} className="text-sm font-medium text-primary">
                        {auditDetails.operateur.telephone}
                      </a>
                    </div>
                  )}
                  {auditDetails.operateur.courriel && (
                    <div className="flex justify-between items-center py-1.5">
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Mail className="w-3 h-3" /> Email
                      </span>
                      <a href={`mailto:${auditDetails.operateur.courriel}`} className="text-sm font-medium text-primary truncate max-w-[180px]">
                        {auditDetails.operateur.courriel}
                      </a>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Samples Tab */}
          <TabsContent value="echantillons" className="mt-3">
            <Card>
              <CardHeader className="p-3 pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2">
                  <FlaskConical className="w-4 h-4" />
                  Échantillonnage
                </CardTitle>
                {!isEditingSampling ? (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-7 text-xs"
                    onClick={initSamplingForm}
                    data-testid="button-edit-sampling"
                  >
                    <Edit2 className="w-3 h-3 mr-1" />
                    Modifier
                  </Button>
                ) : (
                  <div className="flex gap-1">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-7 text-xs"
                      onClick={handleCancelSampling}
                    >
                      Annuler
                    </Button>
                    <Button 
                      size="sm" 
                      className="h-7 text-xs"
                      onClick={handleSaveSampling}
                      disabled={saveSamplingMutation.isPending}
                      data-testid="button-save-sampling"
                    >
                      <Save className="w-3 h-3 mr-1" />
                      Sauver
                    </Button>
                  </div>
                )}
              </CardHeader>
              <CardContent className="p-3 pt-0">
                {isEditingSampling ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label className="text-xs">Type</Label>
                        <Select
                          value={samplingData.echantillonnage}
                          onValueChange={(v) => setSamplingData({ ...samplingData, echantillonnage: v })}
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue placeholder="Type" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="PPCA">PPCA</SelectItem>
                            <SelectItem value="Audit">Audit</SelectItem>
                            <SelectItem value="Investigation">Investigation</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-xs">Nombre</Label>
                        <Input
                          type="number"
                          min="0"
                          className="h-9 text-sm"
                          value={samplingData.nombreEchantillons}
                          onChange={(e) => setSamplingData({ ...samplingData, nombreEchantillons: e.target.value })}
                        />
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs">Produit</Label>
                      <Input
                        className="h-9 text-sm"
                        value={samplingData.produit}
                        onChange={(e) => setSamplingData({ ...samplingData, produit: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Laboratoire</Label>
                      <Select
                        value={samplingData.laboratoire}
                        onValueChange={(v) => setSamplingData({ ...samplingData, laboratoire: v })}
                      >
                        <SelectTrigger className="h-9 text-sm">
                          <SelectValue placeholder="Laboratoire" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="AGQ Maroc">AGQ Maroc</SelectItem>
                          <SelectItem value="LC2A">LC2A</SelectItem>
                          <SelectItem value="CLIC LAB">CLIC LAB</SelectItem>
                          <SelectItem value="AGQ Maroc - LC2A - CLIC LAB">Tous</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label className="text-xs">Multirésidu</Label>
                        <Select
                          value={samplingData.multiresidue}
                          onValueChange={(v) => setSamplingData({ ...samplingData, multiresidue: v })}
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue placeholder="Multi." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="oui">Oui</SelectItem>
                            <SelectItem value="non">Non</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-xs">Date</Label>
                        <Input
                          type="date"
                          className="h-9 text-sm"
                          value={samplingData.dateEchantillonnage}
                          onChange={(e) => setSamplingData({ ...samplingData, dateEchantillonnage: e.target.value })}
                        />
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs">Substance recherchée</Label>
                      <Input
                        className="h-9 text-sm"
                        value={samplingData.substanceRecherche}
                        onChange={(e) => setSamplingData({ ...samplingData, substanceRecherche: e.target.value })}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex justify-between items-center py-1.5 border-b">
                      <span className="text-xs text-muted-foreground">Type</span>
                      <span className="text-sm font-medium">{auditDetails.echantillonnage || "-"}</span>
                    </div>
                    <div className="flex justify-between items-center py-1.5 border-b">
                      <span className="text-xs text-muted-foreground">Nombre</span>
                      <span className="text-sm font-medium">{auditDetails.nombreEchantillons || 0}</span>
                    </div>
                    <div className="flex justify-between items-center py-1.5 border-b">
                      <span className="text-xs text-muted-foreground">Produit</span>
                      <span className="text-sm font-medium">{auditDetails.produit || "-"}</span>
                    </div>
                    <div className="flex justify-between items-center py-1.5 border-b">
                      <span className="text-xs text-muted-foreground">Laboratoire</span>
                      <span className="text-sm font-medium">{auditDetails.laboratoire || "-"}</span>
                    </div>
                    <div className="flex justify-between items-center py-1.5 border-b">
                      <span className="text-xs text-muted-foreground">Multirésidu</span>
                      <span className="text-sm font-medium">{auditDetails.multiresidue === "oui" ? "Oui" : auditDetails.multiresidue === "non" ? "Non" : "-"}</span>
                    </div>
                    <div className="flex justify-between items-center py-1.5 border-b">
                      <span className="text-xs text-muted-foreground">Date</span>
                      <span className="text-sm font-medium">
                        {auditDetails.dateEchantillonnage 
                          ? format(new Date(auditDetails.dateEchantillonnage), "dd/MM/yyyy") 
                          : "-"}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-1.5">
                      <span className="text-xs text-muted-foreground">Substance</span>
                      <span className="text-sm font-medium">{auditDetails.substanceRecherche || "-"}</span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Audit Info - editable by auditeur */}
            <Card className="mt-3">
              <CardHeader className="p-3 pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2">
                  <ClipboardList className="w-4 h-4" />
                  Informations complémentaires
                </CardTitle>
                {!isEditingAuditInfo ? (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-7 text-xs"
                    onClick={initAuditInfoForm}
                    data-testid="button-edit-audit-info-form"
                  >
                    <Edit2 className="w-3 h-3 mr-1" />
                    Modifier
                  </Button>
                ) : (
                  <div className="flex gap-1">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-7 text-xs"
                      onClick={handleCancelAuditInfo}
                    >
                      Annuler
                    </Button>
                    <Button 
                      size="sm" 
                      className="h-7 text-xs"
                      onClick={handleSaveAuditInfo}
                      disabled={saveAuditInfoMutation.isPending}
                      data-testid="button-save-audit-info"
                    >
                      <Save className="w-3 h-3 mr-1" />
                      Sauver
                    </Button>
                  </div>
                )}
              </CardHeader>
              <CardContent className="p-3 pt-0">
                {isEditingAuditInfo ? (
                  <div className="space-y-3">
                    <div>
                      <Label className="text-xs">Sample</Label>
                      <Input
                        className="h-9 text-sm"
                        value={auditInfoData.simple}
                        onChange={(e) => setAuditInfoData({ ...auditInfoData, simple: e.target.value })}
                        placeholder="Sample"
                        data-testid="input-simple"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Le Nombre des samples</Label>
                      <Input
                        className="h-9 text-sm"
                        value={auditInfoData.numberOfSamples}
                        onChange={(e) => setAuditInfoData({ ...auditInfoData, numberOfSamples: e.target.value })}
                        placeholder="Le Nombre des samples"
                        data-testid="input-number-of-samples"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Produit</Label>
                      <Input
                        className="h-9 text-sm"
                        value={auditInfoData.product}
                        onChange={(e) => setAuditInfoData({ ...auditInfoData, product: e.target.value })}
                        placeholder="Produit"
                        data-testid="input-product"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Laboratoire</Label>
                      <Input
                        className="h-9 text-sm"
                        value={auditInfoData.laboratory}
                        onChange={(e) => setAuditInfoData({ ...auditInfoData, laboratory: e.target.value })}
                        placeholder="Laboratoire"
                        data-testid="input-laboratory"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex justify-between items-center py-1.5 border-b">
                      <span className="text-xs text-muted-foreground">Sample</span>
                      <span className="text-sm font-medium" data-testid="text-simple">
                        {(auditDetails as any).simple || "-"}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-1.5 border-b">
                      <span className="text-xs text-muted-foreground">Le Nombre des samples</span>
                      <span className="text-sm font-medium" data-testid="text-number-of-samples">
                        {(auditDetails as any).numberOfSamples || "-"}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-1.5 border-b">
                      <span className="text-xs text-muted-foreground">Produit</span>
                      <span className="text-sm font-medium" data-testid="text-product">
                        {(auditDetails as any).product || "-"}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-1.5">
                      <span className="text-xs text-muted-foreground">Laboratoire</span>
                      <span className="text-sm font-medium" data-testid="text-laboratory">
                        {(auditDetails as any).laboratory || "-"}
                      </span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
        </div>
      </div>

      <MobileNav />
    </div>
  );
}
