import { useState } from "react";
import { useRoute, Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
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
  Map,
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
  Briefcase,
  Timer,
  AlertTriangle,
  X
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
    "pas encore affecté": "Pas encore affecté",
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
  const auditId = params?.id;
  const { toast } = useToast();

  const [isEditingSampling, setIsEditingSampling] = useState(false);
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

  const { data: auditDetails, isLoading, error } = useQuery<AuditWithDetails>({
    queryKey: ["/api/auditeurs/me/audits", auditId],
    enabled: !!auditId,
  });

  const { data: review } = useQuery<Review>({
    queryKey: ["/api/auditeurs/me/audits", auditId, "review"],
    enabled: !!auditId && !!auditDetails?.dateExecution,
  });

  const declareReportMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("PATCH", `/api/auditeurs/me/audits/${auditId}/declare-report`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auditeurs/me/audits", auditId, "review"] });
      toast({
        title: "Succès",
        description: "Le rapport a été déclaré comme inséré",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de déclarer le rapport",
        variant: "destructive",
      });
    },
  });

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

  const getStatusConfig = (statut: string) => {
    const configs: Record<string, { label: string; className: string; bgClass: string }> = {
      "new operator": { label: "Nouvel Opérateur", className: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200", bgClass: "from-blue-500 to-blue-600" },
      "variation": { label: "Variation", className: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200", bgClass: "from-amber-500 to-amber-600" },
      "phase de surveillance": { label: "Surveillance", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200", bgClass: "from-emerald-500 to-emerald-600" },
      "investigation": { label: "Investigation", className: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200", bgClass: "from-purple-500 to-purple-600" },
      "planifie": { label: "Planifié", className: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200", bgClass: "from-blue-500 to-blue-600" },
      "en_cours": { label: "En cours", className: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200", bgClass: "from-amber-500 to-amber-600" },
      "realise": { label: "Réalisé", className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200", bgClass: "from-green-500 to-green-600" },
      "valide": { label: "Validé", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200", bgClass: "from-emerald-500 to-emerald-600" },
    };
    return configs[statut] || { label: statut, className: "bg-gray-100 text-gray-800", bgClass: "from-gray-500 to-gray-600" };
  };

  const getRiskConfig = (level: string) => {
    const configs: Record<string, { className: string; icon: string }> = {
      "low": { className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200", icon: "text-green-500" },
      "medium": { className: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200", icon: "text-amber-500" },
      "high": { className: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200", icon: "text-red-500" },
      "pas encore affecté": { className: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200", icon: "text-gray-500" },
    };
    return configs[level.toLowerCase()] || configs["pas encore affecté"];
  };

  const InfoItem = ({ icon: Icon, label, value, mono = false, testId }: { icon: any; label: string; value: React.ReactNode; mono?: boolean; testId?: string }) => (
    <div className="flex items-start gap-3 py-2">
      <div className="w-8 h-8 rounded-lg bg-muted/50 flex items-center justify-center shrink-0">
        <Icon className="w-4 h-4 text-muted-foreground" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground mb-0.5">{label}</p>
        <div className={`text-sm font-medium ${mono ? "font-mono" : ""}`} data-testid={testId}>
          {value || <span className="text-muted-foreground italic font-normal">Non renseigné</span>}
        </div>
      </div>
    </div>
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-muted/30 pb-28">
        <AuditeurHeader title="Chargement..." backHref="/auditeur" />
        <div className="container mx-auto px-4 py-4 md:py-6 max-w-2xl space-y-4">
          <Skeleton className="h-40 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
        <MobileNav />
      </div>
    );
  }

  if (error || !auditDetails) {
    return (
      <div className="min-h-screen bg-muted/30 pb-28">
        <AuditeurHeader title="Erreur" backHref="/auditeur" />
        <div className="container mx-auto px-4 py-8 max-w-2xl flex items-center justify-center">
          <Card className="max-w-sm w-full">
            <CardContent className="p-8 text-center">
              <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
                <AlertCircle className="w-8 h-8 text-destructive" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Audit non trouvé</h3>
              <p className="text-sm text-muted-foreground mb-6">
                {error instanceof Error ? error.message : "Cet audit n'existe pas ou vous n'y avez pas accès."}
              </p>
              <Link href="/auditeur">
                <Button className="w-full" data-testid="button-back-home">
                  Retour à l'accueil
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
        <MobileNav />
      </div>
    );
  }

  const statusConfig = getStatusConfig(auditDetails.statutAudit);
  const hasSamplingData = auditDetails.echantillonnage || auditDetails.nombreEchantillons || auditDetails.produit || auditDetails.laboratoire;

  return (
    <div className="min-h-screen bg-muted/30 pb-36">
      <AuditeurHeader
        title={`Audit ${auditDetails.code}`}
        backHref="/auditeur"
      />

      <div className="container mx-auto px-4 py-4 md:py-6 max-w-2xl">

        {/* Hero Card with Gradient */}
        <Card className={`mb-5 overflow-hidden border-0 shadow-lg bg-gradient-to-br ${statusConfig.bgClass}`} data-testid="card-audit-hero">
          <CardContent className="p-5 md:p-6">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <Badge className="bg-white/20 text-white border-0 mb-2 dark:bg-white/30" data-testid="badge-audit-status">
                  {statusConfig.label}
                </Badge>
                <h2 className="text-xl md:text-2xl font-bold text-white dark:text-white mb-1" data-testid="text-hero-operateur">
                  {auditDetails.operateur?.nomOperateur || "Opérateur"}
                </h2>
                {auditDetails.site && (
                  <p className="text-white/80 dark:text-white/90 text-sm flex items-center gap-1.5" data-testid="text-hero-site">
                    <MapPin className="w-3.5 h-3.5" />
                    {auditDetails.site.nomSite}
                    {auditDetails.site.province && `, ${auditDetails.site.province}`}
                  </p>
                )}
              </div>
              {auditDetails.operateur && (
                <div className={`w-12 h-12 rounded-xl ${getRiskConfig(auditDetails.operateur.riskLevel).icon} bg-white/20 dark:bg-white/30 flex items-center justify-center`} data-testid="icon-risk-level">
                  <Shield className="w-6 h-6 text-white" />
                </div>
              )}
            </div>

            <div className="flex items-center gap-4 text-white/90 dark:text-white text-sm">
              <div className="flex items-center gap-1.5" data-testid="text-hero-date">
                <Calendar className="w-4 h-4" />
                {format(new Date(auditDetails.dateAudit), "d MMM yyyy", { locale: fr })}
              </div>
              {auditDetails.typeAudit && (
                <div className="flex items-center gap-1.5" data-testid="text-hero-type">
                  <FileText className="w-4 h-4" />
                  {auditDetails.typeAudit.typeAudit}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Quick Stats Row */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          <Card className="p-3 text-center" data-testid="stat-type-visite">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-1.5">
              <ClipboardList className="w-4 h-4 text-primary" />
            </div>
            <p className="text-xs text-muted-foreground">Type visite</p>
            <p className="text-sm font-medium" data-testid="text-stat-type-visite">
              {auditDetails.typeVisite === "A" ? "Annoncée" : auditDetails.typeVisite === "NA" ? "Non annoncée" : "-"}
            </p>
          </Card>
          
          <Card className="p-3 text-center" data-testid="stat-echantillons">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center mx-auto mb-1.5">
              <TestTube className="w-4 h-4 text-amber-600" />
            </div>
            <p className="text-xs text-muted-foreground">Échantillons</p>
            <p className="text-sm font-medium" data-testid="text-stat-echantillons">{auditDetails.nombreEchantillons || "0"}</p>
          </Card>
          
          <Card className="p-3 text-center" data-testid="stat-gps">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center mx-auto mb-1.5">
              <Navigation className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-xs text-muted-foreground">GPS</p>
            <p className="text-sm font-medium" data-testid="text-stat-gps">
              {auditDetails.latitude ? "Capturé" : "En attente"}
            </p>
          </Card>
        </div>

        {/* Accordion Sections */}
        <Accordion type="multiple" defaultValue={["audit-info", "sampling"]} className="space-y-3">
          
          {/* Audit Information */}
          <AccordionItem value="audit-info" className="border rounded-xl overflow-hidden bg-background">
            <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-muted/50" data-testid="accordion-audit-info">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
                  <FileText className="w-4.5 h-4.5 text-primary" />
                </div>
                <div className="text-left">
                  <p className="font-semibold text-sm">Informations de l'audit</p>
                  <p className="text-xs text-muted-foreground font-normal">Dates, type et assignations</p>
                </div>
              </div>
            </AccordionTrigger>
            <AccordionContent className="px-4 pb-4">
              <div className="space-y-1 pt-2">
                <InfoItem
                  icon={Calendar}
                  label="Date de l'audit"
                  value={format(new Date(auditDetails.dateAudit), "EEEE d MMMM yyyy 'à' HH:mm", { locale: fr })}
                  testId="text-audit-date"
                />
                
                {auditDetails.dateExecution && (
                  <InfoItem
                    icon={CheckCircle2}
                    label="Date d'exécution"
                    value={format(new Date(auditDetails.dateExecution), "EEEE d MMMM yyyy 'à' HH:mm", { locale: fr })}
                  />
                )}

                {auditDetails.typeAudit && (
                  <InfoItem
                    icon={FileText}
                    label="Type d'audit"
                    value={auditDetails.typeAudit.typeAudit}
                    testId="text-audit-type"
                  />
                )}

                <InfoItem
                  icon={ClipboardList}
                  label="Type de visite"
                  value={auditDetails.typeVisite === "A" ? "Annoncée" : auditDetails.typeVisite === "NA" ? "Non annoncée" : auditDetails.typeVisite}
                  testId="text-type-visite"
                />

                {auditDetails.latitude && auditDetails.longitude && (
                  <InfoItem
                    icon={MapPin}
                    label="Coordonnées GPS capturées"
                    value={`${parseFloat(auditDetails.latitude).toFixed(6)}, ${parseFloat(auditDetails.longitude).toFixed(6)}`}
                    mono
                    testId="text-coordinates"
                  />
                )}

                {auditDetails.auditeurs && auditDetails.auditeurs.length > 0 && (
                  <div className="pt-3 border-t mt-3">
                    <p className="text-xs text-muted-foreground mb-2">Auditeurs assignés</p>
                    <div className="flex flex-wrap gap-2">
                      {auditDetails.auditeurs.map((auditeur) => (
                        <Badge key={auditeur.id} variant="secondary" className="font-normal" data-testid={`badge-auditeur-${auditeur.id}`}>
                          <User className="w-3 h-3 mr-1.5" />
                          {auditeur.prenom} {auditeur.nom}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {auditDetails.observations && (
                  <div className="pt-3 border-t mt-3">
                    <p className="text-xs text-muted-foreground mb-2">Observations</p>
                    <p className="text-sm bg-muted/50 rounded-lg p-3" data-testid="text-observations">
                      {auditDetails.observations}
                    </p>
                  </div>
                )}
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* Sampling Section */}
          <AccordionItem value="sampling" className="border rounded-xl overflow-hidden bg-background">
            <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-muted/50" data-testid="accordion-sampling">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-amber-500/10 flex items-center justify-center">
                  <TestTube className="w-4.5 h-4.5 text-amber-600" />
                </div>
                <div className="text-left">
                  <p className="font-semibold text-sm">Échantillonnage</p>
                  <p className="text-xs text-muted-foreground font-normal">
                    {hasSamplingData ? "Données saisies" : "À compléter"}
                  </p>
                </div>
              </div>
            </AccordionTrigger>
            <AccordionContent className="px-4 pb-4">
              <div className="pt-2">
                {!isEditingSampling && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={initSamplingForm}
                    className="mb-4 w-full"
                    data-testid="button-edit-sampling"
                  >
                    <Edit2 className="w-4 h-4 mr-2" />
                    {hasSamplingData ? "Modifier les données" : "Saisir les données d'échantillonnage"}
                  </Button>
                )}

                {isEditingSampling ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="echantillon" className="text-xs">Nom de l'échantillon</Label>
                        <Input
                          id="echantillon"
                          placeholder="Ex: Tomates bio lot A"
                          value={samplingData.echantillonnage}
                          onChange={(e) => setSamplingData({ ...samplingData, echantillonnage: e.target.value })}
                          data-testid="input-sampling-echantillon"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="nombreEchantillons" className="text-xs">Nombre d'échantillons</Label>
                        <Input
                          id="nombreEchantillons"
                          type="number"
                          min="0"
                          placeholder="0"
                          value={samplingData.nombreEchantillons}
                          onChange={(e) => setSamplingData({ ...samplingData, nombreEchantillons: e.target.value })}
                          data-testid="input-sampling-nombre"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="produit" className="text-xs">Produit analysé</Label>
                        <Input
                          id="produit"
                          placeholder="Type de produit"
                          value={samplingData.produit}
                          onChange={(e) => setSamplingData({ ...samplingData, produit: e.target.value })}
                          data-testid="input-sampling-produit"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="laboratoire" className="text-xs">Laboratoire</Label>
                        <Select 
                          value={samplingData.laboratoire} 
                          onValueChange={(value) => setSamplingData({ ...samplingData, laboratoire: value })}
                        >
                          <SelectTrigger data-testid="select-sampling-laboratoire">
                            <SelectValue placeholder="Sélectionner un laboratoire" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="AGQ Maroc">AGQ Maroc</SelectItem>
                            <SelectItem value="LC2A">LC2A</SelectItem>
                            <SelectItem value="CLIC LAB">CLIC LAB</SelectItem>
                            <SelectItem value="AGQ Maroc - LC2A - CLIC LAB">AGQ Maroc - LC2A - CLIC LAB</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="substanceRecherche" className="text-xs">Substance à rechercher</Label>
                      <Input
                        id="substanceRecherche"
                        placeholder="Substances ou résidus recherchés"
                        value={samplingData.substanceRecherche}
                        onChange={(e) => setSamplingData({ ...samplingData, substanceRecherche: e.target.value })}
                        data-testid="input-sampling-substance"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="multiresidue" className="text-xs">Multirésidu</Label>
                        <Select 
                          value={samplingData.multiresidue} 
                          onValueChange={(value) => setSamplingData({ ...samplingData, multiresidue: value })}
                        >
                          <SelectTrigger data-testid="select-sampling-multiresidue">
                            <SelectValue placeholder="Sélectionner" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="oui">Oui</SelectItem>
                            <SelectItem value="non">Non</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="dateEchantillonnage" className="text-xs">Date d'échantillonnage</Label>
                        <Input
                          id="dateEchantillonnage"
                          type="date"
                          value={samplingData.dateEchantillonnage}
                          onChange={(e) => setSamplingData({ ...samplingData, dateEchantillonnage: e.target.value })}
                          data-testid="input-sampling-date"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="typeEchantillon" className="text-xs">Type d'échantillon</Label>
                        <Select 
                          value={samplingData.typeEchantillon} 
                          onValueChange={(value) => setSamplingData({ ...samplingData, typeEchantillon: value })}
                        >
                          <SelectTrigger data-testid="select-sampling-type">
                            <SelectValue placeholder="Sélectionner" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="ppca">PPCA</SelectItem>
                            <SelectItem value="auditeur">Auditeur</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="flex gap-2 pt-2">
                      <Button 
                        onClick={handleSaveSampling} 
                        disabled={saveSamplingMutation.isPending}
                        className="flex-1"
                        data-testid="button-save-sampling"
                      >
                        <Save className="w-4 h-4 mr-2" />
                        {saveSamplingMutation.isPending ? "Enregistrement..." : "Enregistrer"}
                      </Button>
                      <Button 
                        variant="outline" 
                        onClick={handleCancelSampling}
                        disabled={saveSamplingMutation.isPending}
                        data-testid="button-cancel-sampling"
                      >
                        Annuler
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <InfoItem icon={TestTube} label="Échantillon" value={auditDetails.echantillonnage} testId="text-echantillon" />
                    <InfoItem icon={Hash} label="Nombre d'échantillons" value={auditDetails.nombreEchantillons?.toString()} testId="text-nombre-echantillons" />
                    <InfoItem icon={Package} label="Produit" value={auditDetails.produit} testId="text-produit" />
                    <InfoItem icon={FlaskConical} label="Laboratoire" value={auditDetails.laboratoire} testId="text-echantillon-laboratoire" />
                    <InfoItem icon={FlaskConical} label="Substance à rechercher" value={auditDetails.substanceRecherche} testId="text-substance-recherche" />
                    <InfoItem 
                      icon={CheckCircle2} 
                      label="Multirésidu" 
                      value={auditDetails.multiresidue ? (
                        <Badge variant={auditDetails.multiresidue === "oui" ? "default" : "secondary"}>
                          {auditDetails.multiresidue === "oui" ? "Oui" : "Non"}
                        </Badge>
                      ) : null}
                      testId="badge-multiresidue"
                    />
                    <InfoItem 
                      icon={Calendar} 
                      label="Date d'échantillonnage" 
                      value={auditDetails.dateEchantillonnage ? format(new Date(auditDetails.dateEchantillonnage), "d MMMM yyyy", { locale: fr }) : null}
                      testId="text-date-echantillonnage"
                    />
                    <InfoItem 
                      icon={ClipboardList} 
                      label="Type d'échantillon" 
                      value={auditDetails.typeEchantillon ? (
                        <Badge variant="outline">
                          {auditDetails.typeEchantillon === "ppca" ? "PPCA" : "Auditeur"}
                        </Badge>
                      ) : null}
                      testId="badge-type-echantillon"
                    />
                  </div>
                )}
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* Report Declaration Section - Only show if audit is completed */}
          {auditDetails.dateExecution && (
            <AccordionItem value="report" className="border rounded-xl overflow-hidden bg-background">
              <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-muted/50" data-testid="accordion-report">
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                    review?.rapportDeclare === "oui" 
                      ? "bg-emerald-500/10" 
                      : review?.statutDelaiAuditeur === "hors_delai"
                        ? "bg-red-500/10"
                        : "bg-orange-500/10"
                  }`}>
                    {review?.rapportDeclare === "oui" ? (
                      <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600" />
                    ) : review?.statutDelaiAuditeur === "hors_delai" ? (
                      <AlertTriangle className="w-4.5 h-4.5 text-red-600" />
                    ) : (
                      <Timer className="w-4.5 h-4.5 text-orange-600" />
                    )}
                  </div>
                  <div className="text-left">
                    <p className="font-semibold text-sm">Déclaration du rapport</p>
                    <p className="text-xs text-muted-foreground font-normal">
                      {review?.rapportDeclare === "oui" 
                        ? "Rapport déclaré" 
                        : review?.statutDelaiAuditeur === "hors_delai"
                          ? "Délai dépassé"
                          : review 
                            ? `${review.delaiAuditeurJours}j pour déclarer` 
                            : "Suivi non initialisé"
                      }
                    </p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4">
                <div className="pt-2 space-y-4">
                  {review ? (
                    <>
                      {/* Type d'observation */}
                      {review.typeObservation && (
                        <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg border">
                          <div className="flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 text-muted-foreground" />
                            <span className="text-sm font-medium">Type d'observation</span>
                          </div>
                          <Badge 
                            className={
                              review.typeObservation.toUpperCase() === "NC" 
                                ? "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
                                : review.typeObservation.toLowerCase() === "inobservation"
                                  ? "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200"
                                  : "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200"
                            }
                            data-testid="badge-type-observation"
                          >
                            {review.typeObservation.toLowerCase() === "irregularite" ? "Irrégularité" : 
                             review.typeObservation.toLowerCase() === "infraction" ? "Infraction" : 
                             review.typeObservation.toLowerCase() === "inobservation" ? "Inobservation" :
                             review.typeObservation.toUpperCase() === "NC" ? "NC" :
                             review.typeObservation}
                          </Badge>
                        </div>
                      )}

                      {/* Timer visuel avec barre de progression */}
                      {review.rapportDeclare !== "oui" && (() => {
                        const now = new Date();
                        
                        // Fallback: utiliser dateExecution de l'audit si dateFinAudit manque
                        const startDate = review.dateFinAudit 
                          ? new Date(review.dateFinAudit) 
                          : auditDetails.dateExecution 
                            ? new Date(auditDetails.dateExecution)
                            : null;
                        
                        // Calcul du délai selon le type d'observation
                        const getDelaiFromType = (type: string | null | undefined): number => {
                          if (!type) return 30;
                          const t = type.toLowerCase();
                          if (t === "nc") return 30;
                          if (t === "inobservation") return 20;
                          if (t === "irregularite" || t === "infraction") return 4;
                          return 30;
                        };
                        
                        const totalDays = review.delaiAuditeurJours || getDelaiFromType(review.typeObservation);
                        
                        // Calcul de la deadline: utiliser dateLimiteDeclarationRapport ou calculer
                        let deadline: Date | null = null;
                        if (review.dateLimiteDeclarationRapport) {
                          deadline = new Date(review.dateLimiteDeclarationRapport);
                        } else if (startDate) {
                          deadline = new Date(startDate);
                          deadline.setDate(deadline.getDate() + totalDays);
                        }
                        
                        // Vérifier que les données sont valides
                        if (!startDate || !deadline || isNaN(startDate.getTime()) || isNaN(deadline.getTime())) {
                          return (
                            <div className="p-4 rounded-lg bg-muted/50 border border-dashed">
                              <div className="flex items-center gap-2 text-muted-foreground">
                                <AlertCircle className="w-5 h-5" />
                                <span className="text-sm">Données du timer incomplètes. Veuillez contacter l'administrateur.</span>
                              </div>
                            </div>
                          );
                        }
                        
                        const daysRemaining = differenceInDays(deadline, now);
                        const hoursRemaining = Math.abs(differenceInHours(deadline, now) % 24);
                        const daysPassed = differenceInDays(now, startDate);
                        const progressPercent = totalDays > 0 ? Math.min(100, Math.max(0, (daysPassed / totalDays) * 100)) : 100;
                        const isOverdue = now > deadline;
                        const isUrgent = daysRemaining <= 2 && daysRemaining >= 0 && !isOverdue;
                        
                        // Calcul de la durée de retard
                        const daysOverdue = isOverdue ? Math.abs(differenceInDays(now, deadline)) : 0;
                        const hoursOverdue = isOverdue ? Math.abs(differenceInHours(now, deadline) % 24) : 0;

                        return (
                          <div className={`p-4 rounded-lg border-2 ${
                            isOverdue 
                              ? "bg-red-50 border-red-200 dark:bg-red-950 dark:border-red-800" 
                              : isUrgent
                                ? "bg-amber-50 border-amber-200 dark:bg-amber-950 dark:border-amber-800"
                                : "bg-blue-50 border-blue-200 dark:bg-blue-950 dark:border-blue-800"
                          }`}>
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center gap-2">
                                <Timer className={`w-5 h-5 ${
                                  isOverdue ? "text-red-600" : isUrgent ? "text-amber-600" : "text-blue-600"
                                }`} />
                                <span className="font-semibold text-sm">
                                  {isOverdue ? "En retard" : "Temps restant"}
                                </span>
                              </div>
                              <div className={`text-right ${
                                isOverdue ? "text-red-700 dark:text-red-400" : isUrgent ? "text-amber-700 dark:text-amber-400" : "text-blue-700 dark:text-blue-400"
                              }`}>
                                {isOverdue ? (
                                  <div data-testid="text-days-overdue">
                                    <span className="text-2xl font-bold">+{daysOverdue}</span>
                                    <span className="text-sm ml-1">j</span>
                                    {daysOverdue < 3 && (
                                      <>
                                        <span className="text-lg font-bold ml-2">{hoursOverdue}</span>
                                        <span className="text-sm ml-1">h</span>
                                      </>
                                    )}
                                    <span className="block text-xs mt-1">de retard</span>
                                  </div>
                                ) : (
                                  <>
                                    <span className="text-2xl font-bold" data-testid="text-days-remaining">{daysRemaining}</span>
                                    <span className="text-sm ml-1">j</span>
                                    {daysRemaining < 3 && (
                                      <>
                                        <span className="text-lg font-bold ml-2">{hoursRemaining}</span>
                                        <span className="text-sm ml-1">h</span>
                                      </>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                            
                            <Progress 
                              value={isOverdue ? 100 : progressPercent} 
                              className={`h-2 ${
                                isOverdue 
                                  ? "[&>div]:bg-red-500" 
                                  : isUrgent
                                    ? "[&>div]:bg-amber-500"
                                    : "[&>div]:bg-blue-500"
                              }`}
                            />
                            
                            <div className="flex justify-between mt-2 text-xs text-muted-foreground">
                              <span>Audit terminé: {startDate ? format(startDate, "d MMM", { locale: fr }) : "-"}</span>
                              <span className={isOverdue ? "text-red-600 font-medium" : ""}>
                                Limite: {format(deadline, "d MMM yyyy", { locale: fr })}
                              </span>
                            </div>
                            
                            {isOverdue && (
                              <p className="text-xs text-red-600 dark:text-red-400 mt-2 text-center font-medium">
                                Veuillez déclarer votre rapport immédiatement
                              </p>
                            )}
                          </div>
                        );
                      })()}

                      {/* Statut et dates */}
                      <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                        <div>
                          <p className="text-sm font-medium">Statut du rapport</p>
                          <p className="text-xs text-muted-foreground">
                            {review.rapportDeclare === "oui" ? "Déclaré dans la base externe" : "En attente de déclaration"}
                          </p>
                        </div>
                        <Badge 
                          className={
                            review.statutDelaiAuditeur === "a_temps" 
                              ? "bg-emerald-500/10 text-emerald-600" 
                              : review.statutDelaiAuditeur === "hors_delai"
                                ? "bg-red-500/10 text-red-600"
                                : "bg-blue-500/10 text-blue-600"
                          }
                          data-testid="badge-statut-rapport"
                        >
                          {review.statutDelaiAuditeur === "a_temps" 
                            ? "À temps" 
                            : review.statutDelaiAuditeur === "hors_delai"
                              ? "Hors délai"
                              : "En cours"
                          }
                        </Badge>
                      </div>

                      {review.dateLimiteDeclarationRapport && (
                        <InfoItem
                          icon={Clock}
                          label="Date limite de déclaration"
                          value={format(new Date(review.dateLimiteDeclarationRapport), "EEEE d MMMM yyyy", { locale: fr })}
                          testId="text-date-limite-rapport"
                        />
                      )}

                      {review.dateDeclarationRapport && (
                        <InfoItem
                          icon={CheckCircle2}
                          label="Rapport déclaré le"
                          value={format(new Date(review.dateDeclarationRapport), "EEEE d MMMM yyyy 'à' HH:mm", { locale: fr })}
                          testId="text-date-declaration-rapport"
                        />
                      )}

                      {/* Choix OUI/NON pour la déclaration du rapport */}
                      {review.rapportDeclare !== "oui" && (
                        <div className="space-y-4">
                          <div className="p-4 bg-muted/30 rounded-lg border">
                            <p className="text-sm font-medium text-center mb-4">
                              Rapport inséré dans la base externe ?
                            </p>
                            <div className="flex gap-3">
                              <Button
                                onClick={() => declareReportMutation.mutate()}
                                disabled={declareReportMutation.isPending}
                                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                                size="lg"
                                data-testid="button-declare-report-oui"
                              >
                                {declareReportMutation.isPending ? (
                                  "Enregistrement..."
                                ) : (
                                  <>
                                    <CheckCircle2 className="w-5 h-5 mr-2" />
                                    OUI
                                  </>
                                )}
                              </Button>
                              <Button
                                variant="outline"
                                disabled={true}
                                className="flex-1 opacity-50 cursor-not-allowed"
                                size="lg"
                                data-testid="button-declare-report-non"
                              >
                                <X className="w-5 h-5 mr-2" />
                                NON
                              </Button>
                            </div>
                            <p className="text-xs text-muted-foreground text-center mt-3">
                              Cliquez sur OUI une fois le rapport inséré dans la base externe
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Message de succès après déclaration */}
                      {review.rapportDeclare === "oui" && (
                        <div className="p-4 bg-emerald-50 dark:bg-emerald-950 rounded-lg border border-emerald-200 dark:border-emerald-800">
                          <div className="flex items-center gap-3">
                            <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                            <div>
                              <p className="font-medium text-emerald-800 dark:text-emerald-200">
                                Rapport déclaré avec succès
                              </p>
                              <p className="text-sm text-emerald-600 dark:text-emerald-400">
                                Votre déclaration a été enregistrée {review.statutDelaiAuditeur === "a_temps" ? "dans les délais" : "hors délai"}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Section Suivi Détails - tous les champs */}
                      <div className="mt-6 pt-4 border-t">
                        <h4 className="text-sm font-semibold mb-4 flex items-center gap-2">
                          <FileText className="w-4 h-4" />
                          Suivi détails
                        </h4>
                        
                        <div className="space-y-3">
                          {/* Date Limite Déclaration Rapport */}
                          <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg border" data-testid="suivi-date-limite">
                            <span className="text-sm text-muted-foreground">Date limite déclaration rapport</span>
                            <span className="text-sm font-medium" data-testid="text-suivi-date-limite">
                              {review.dateLimiteDeclarationRapport 
                                ? format(new Date(review.dateLimiteDeclarationRapport), "dd/MM/yyyy", { locale: fr })
                                : "-"
                              }
                            </span>
                          </div>

                          {/* Rapport Déclaré Base Externe */}
                          <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg border" data-testid="suivi-rapport-declare">
                            <span className="text-sm text-muted-foreground">Rapport déclaré base externe</span>
                            <Badge 
                              className={review.rapportDeclare === "oui" 
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200"
                                : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                              }
                              data-testid="badge-rapport-declare"
                            >
                              {review.rapportDeclare === "oui" ? "Oui" : "Non"}
                            </Badge>
                          </div>

                          {/* Date Déclaration Rapport */}
                          <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg border" data-testid="suivi-date-declaration">
                            <span className="text-sm text-muted-foreground">Date déclaration rapport</span>
                            <span className="text-sm font-medium" data-testid="text-suivi-date-declaration">
                              {review.dateDeclarationRapport 
                                ? format(new Date(review.dateDeclarationRapport), "dd/MM/yyyy HH:mm", { locale: fr })
                                : "-"
                              }
                            </span>
                          </div>

                          {/* Statut Délai Auditeur */}
                          <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg border" data-testid="suivi-statut-auditeur">
                            <span className="text-sm text-muted-foreground">Statut délai auditeur</span>
                            <Badge 
                              className={
                                review.statutDelaiAuditeur === "a_temps" 
                                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200"
                                  : review.statutDelaiAuditeur === "hors_delai"
                                    ? "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
                                    : "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
                              }
                              data-testid="badge-statut-auditeur"
                            >
                              {review.statutDelaiAuditeur === "a_temps" 
                                ? "À temps" 
                                : review.statutDelaiAuditeur === "hors_delai"
                                  ? "Hors délai"
                                  : "En cours"
                              }
                            </Badge>
                          </div>

                          {/* Délai Reviewer Jours */}
                          <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg border" data-testid="suivi-delai-reviewer">
                            <span className="text-sm text-muted-foreground">Délai reviewer (jours)</span>
                            <span className="text-sm font-medium font-mono" data-testid="text-delai-reviewer">
                              {review.delaiReviewerJours != null ? `${review.delaiReviewerJours}j` : "-"}
                            </span>
                          </div>

                          {/* Date Début Timer Reviewer */}
                          <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg border" data-testid="suivi-date-debut-reviewer">
                            <span className="text-sm text-muted-foreground">Date début timer reviewer</span>
                            <span className="text-sm font-medium" data-testid="text-date-debut-reviewer">
                              {review.dateDebutTimerReviewer 
                                ? format(new Date(review.dateDebutTimerReviewer), "dd/MM/yyyy HH:mm", { locale: fr })
                                : "-"
                              }
                            </span>
                          </div>

                          {/* Date Limite Review */}
                          <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg border" data-testid="suivi-date-limite-review">
                            <span className="text-sm text-muted-foreground">Date limite review</span>
                            <span className="text-sm font-medium" data-testid="text-date-limite-review">
                              {review.dateLimiteReview 
                                ? format(new Date(review.dateLimiteReview), "dd/MM/yyyy", { locale: fr })
                                : "-"
                              }
                            </span>
                          </div>

                          {/* Date Réalisation Review */}
                          <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg border" data-testid="suivi-date-realisation-review">
                            <span className="text-sm text-muted-foreground">Date réalisation review</span>
                            <span className="text-sm font-medium" data-testid="text-date-realisation-review">
                              {review.dateRealisationReview 
                                ? format(new Date(review.dateRealisationReview), "dd/MM/yyyy HH:mm", { locale: fr })
                                : "-"
                              }
                            </span>
                          </div>

                          {/* Commentaire Reviewer */}
                          <div className="p-3 bg-muted/30 rounded-lg border" data-testid="suivi-commentaire-reviewer">
                            <span className="text-sm text-muted-foreground block mb-2">Commentaire reviewer</span>
                            <p className="text-sm" data-testid="text-commentaire-reviewer">
                              {review.commentaireReviewer || "-"}
                            </p>
                          </div>

                          {/* Statut Délai Reviewer */}
                          <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg border" data-testid="suivi-statut-reviewer">
                            <span className="text-sm text-muted-foreground">Statut délai reviewer</span>
                            <Badge 
                              className={
                                review.statutDelaiReviewer === "a_temps" 
                                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200"
                                  : review.statutDelaiReviewer === "hors_delai"
                                    ? "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
                                    : review.statutDelaiReviewer === "en_cours"
                                      ? "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
                                      : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                              }
                              data-testid="badge-statut-reviewer"
                            >
                              {review.statutDelaiReviewer === "a_temps" 
                                ? "À temps" 
                                : review.statutDelaiReviewer === "hors_delai"
                                  ? "Hors délai"
                                  : review.statutDelaiReviewer === "en_cours"
                                    ? "En cours"
                                    : "En attente"
                              }
                            </Badge>
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      Le suivi du rapport sera disponible après la création de la fiche de suivi.
                    </p>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>
          )}

          {/* Operator Section */}
          {auditDetails.operateur && (
            <AccordionItem value="operator" className="border rounded-xl overflow-hidden bg-background">
              <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-muted/50" data-testid="accordion-operator">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-blue-500/10 flex items-center justify-center">
                    <Building2 className="w-4.5 h-4.5 text-blue-600" />
                  </div>
                  <div className="text-left">
                    <p className="font-semibold text-sm">Opérateur</p>
                    <p className="text-xs text-muted-foreground font-normal">{auditDetails.operateur.nomOperateur}</p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4">
                <div className="space-y-1 pt-2">
                  <div className="flex items-center justify-between pb-3 border-b mb-3">
                    <div>
                      <p className="font-semibold" data-testid="text-operateur-nom">{auditDetails.operateur.nomOperateur}</p>
                      <p className="text-sm font-mono text-muted-foreground" data-testid="text-operateur-code">
                        {auditDetails.operateur.code}
                      </p>
                    </div>
                    <Badge className={getRiskConfig(auditDetails.operateur.riskLevel).className}>
                      {translateRiskLevel(auditDetails.operateur.riskLevel)}
                    </Badge>
                  </div>

                  <InfoItem 
                    icon={MapPin} 
                    label="Adresse" 
                    value={
                      <div>
                        <p data-testid="text-operateur-adresse">{auditDetails.operateur.adresse}</p>
                        <p className="text-muted-foreground">
                          {auditDetails.operateur.zipCode && `${auditDetails.operateur.zipCode} `}
                          {auditDetails.operateur.city}
                          {auditDetails.operateur.governorate && `, ${auditDetails.operateur.governorate}`}
                        </p>
                      </div>
                    }
                  />
                  
                  <InfoItem 
                    icon={Phone} 
                    label="Téléphone" 
                    value={auditDetails.operateur.telephone}
                    testId="text-operateur-telephone"
                  />
                  
                  <InfoItem 
                    icon={Mail} 
                    label="Email" 
                    value={auditDetails.operateur.courriel}
                    testId="text-operateur-email"
                  />
                  
                  <InfoItem 
                    icon={FileText} 
                    label="Programme de certification" 
                    value={auditDetails.operateur.certificateProgramme}
                    testId="text-operateur-programme"
                  />
                  
                  <InfoItem 
                    icon={Briefcase} 
                    label="Activité" 
                    value={
                      <span>
                        <span className="font-mono font-semibold">{auditDetails.operateur.activite}</span>
                        {" - "}
                        {getActivityLabel(auditDetails.operateur.activite)}
                      </span>
                    }
                    testId="text-operateur-activite"
                  />
                </div>
              </AccordionContent>
            </AccordionItem>
          )}

          {/* Site Section */}
          {auditDetails.site && (
            <AccordionItem value="site" className="border rounded-xl overflow-hidden bg-background">
              <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-muted/50" data-testid="accordion-site">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                    <Map className="w-4.5 h-4.5 text-emerald-600" />
                  </div>
                  <div className="text-left">
                    <p className="font-semibold text-sm">Site d'audit</p>
                    <p className="text-xs text-muted-foreground font-normal">{auditDetails.site.nomSite}</p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4">
                <div className="space-y-1 pt-2">
                  <div className="pb-3 border-b mb-3">
                    <p className="font-semibold" data-testid="text-site-nom">{auditDetails.site.nomSite}</p>
                  </div>

                  {auditDetails.site.adresse && (
                    <InfoItem 
                      icon={MapPin} 
                      label="Adresse" 
                      value={
                        <span data-testid="text-site-adresse">
                          {auditDetails.site.adresse}
                          {auditDetails.site.province && `, ${auditDetails.site.province}`}
                        </span>
                      }
                    />
                  )}
                  
                  {auditDetails.site.latitude && auditDetails.site.longitude && (
                    <InfoItem 
                      icon={Navigation} 
                      label="Coordonnées GPS du site" 
                      value={`${parseFloat(auditDetails.site.latitude).toFixed(6)}, ${parseFloat(auditDetails.site.longitude).toFixed(6)}`}
                      mono
                      testId="text-site-coordinates"
                    />
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>
          )}
        </Accordion>
      </div>
      
      {/* Floating Action Button */}
      <div className="fixed bottom-20 left-0 right-0 px-4 pb-4 z-40">
        <div className="container mx-auto max-w-2xl">
          <Link href={`/auditeur/audit/${auditDetails.id}/execution`}>
            <Button 
              size="lg" 
              className="w-full shadow-xl bg-primary hover:bg-primary/90 h-14 text-base font-semibold rounded-xl"
              data-testid="button-execute-audit"
            >
              <Play className="w-5 h-5 mr-2" />
              Exécuter l'audit
              <ChevronRight className="w-5 h-5 ml-2" />
            </Button>
          </Link>
        </div>
      </div>
      
      <MobileNav />
    </div>
  );
}
