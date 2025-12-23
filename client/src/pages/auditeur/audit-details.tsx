import { useRoute, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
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
  Hash
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { MobileNav } from "@/components/auditeur/mobile-nav";
import { AuditeurHeader } from "@/components/auditeur/auditeur-header";
import type { Audit, Operateur, SiteAudit, TypeAudit, Auditeur } from "@shared/schema";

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

  const { data: auditDetails, isLoading, error } = useQuery<AuditWithDetails>({
    queryKey: ["/api/auditeurs/me/audits", auditId],
    enabled: !!auditId,
  });

  const getStatusBadge = (statut: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      "new operator": { label: "New Operator", className: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
      "variation": { label: "Variation", className: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200" },
      "phase de surveillance": { label: "Phase de Surveillance", className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" },
      "investigation": { label: "Investigation", className: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200" },
      "planifie": { label: "Planifié", className: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
      "en_cours": { label: "En cours", className: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200" },
      "realise": { label: "Réalisé", className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" },
      "valide": { label: "Validé", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200" },
    };
    const variant = variants[statut] || { label: statut, className: "bg-gray-100 text-gray-800" };
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  const getRiskBadge = (level: string) => {
    const variants: Record<string, string> = {
      "low": "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
      "medium": "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
      "high": "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
      "pas encore affecté": "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200",
    };
    return <Badge className={variants[level.toLowerCase()] || variants["pas encore affecté"]}>{translateRiskLevel(level)}</Badge>;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-muted/30 pb-24">
        <AuditeurHeader title="Chargement..." backHref="/auditeur" />
        <div className="container mx-auto px-4 py-4 md:py-6 max-w-3xl space-y-4">
          <Skeleton className="h-48 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
        <MobileNav />
      </div>
    );
  }

  if (error || !auditDetails) {
    return (
      <div className="min-h-screen bg-muted/30 pb-24">
        <AuditeurHeader title="Erreur" backHref="/auditeur" />
        <div className="container mx-auto px-4 py-4 md:py-6 max-w-3xl flex items-center justify-center">
          <Card className="max-w-md">
            <CardContent className="p-8 md:p-12 text-center">
              <AlertCircle className="w-12 h-12 mx-auto mb-4 text-destructive" />
              <h3 className="text-lg font-semibold mb-2">Audit non trouvé</h3>
              <p className="text-sm text-muted-foreground mb-4">
                {error instanceof Error ? error.message : "Cet audit n'existe pas ou vous n'y avez pas accès."}
              </p>
              <Link href="/auditeur">
                <Button data-testid="button-back-home">Retour à l'accueil</Button>
              </Link>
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
        title={`Audit ${auditDetails.code}`}
        subtitle="Détails de l'audit et de l'opérateur"
        backHref="/auditeur"
        rightSlot={getStatusBadge(auditDetails.statutAudit)}
      />

      <div className="container mx-auto px-4 py-4 md:py-6 max-w-3xl">

        {/* Actions rapides - Hero Section */}
        <Card className="mb-4 md:mb-6 overflow-hidden border-0 shadow-lg bg-gradient-to-br from-primary/90 to-primary">
          <CardContent className="p-0">
            <div className="p-5 md:p-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
                      <Play className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-white">Prêt à démarrer ?</h3>
                      <p className="text-sm text-white/80">
                        {auditDetails.operateur?.nomOperateur || "Opérateur"}
                        {auditDetails.site && ` • ${auditDetails.site.nomSite}`}
                      </p>
                    </div>
                  </div>
                </div>
                <Link href={`/auditeur/audit/${auditDetails.id}/execution`}>
                  <Button 
                    size="lg" 
                    className="w-full md:w-auto bg-white text-primary hover:bg-white/90 shadow-md font-semibold"
                    data-testid="button-execute-audit"
                  >
                    <Play className="w-5 h-5 mr-2" />
                    Exécuter l'audit
                  </Button>
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Informations de l'audit */}
        <Card className="mb-4 md:mb-6">
          <CardHeader className="p-4 md:p-6 pb-3">
            <CardTitle className="text-base md:text-lg flex items-center gap-2">
              <FileText className="w-5 h-5" />
              Informations de l'audit
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0 md:p-6 md:pt-0 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-start gap-3">
                <Calendar className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">Date de l'audit</p>
                  <p className="text-sm font-medium" data-testid="text-audit-date">
                    {format(new Date(auditDetails.dateAudit), "dd MMMM yyyy 'à' HH:mm", { locale: fr })}
                  </p>
                </div>
              </div>
              
              {auditDetails.dateExecution && (
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Date d'exécution</p>
                    <p className="text-sm font-medium">
                      {format(new Date(auditDetails.dateExecution), "dd MMMM yyyy 'à' HH:mm", { locale: fr })}
                    </p>
                  </div>
                </div>
              )}

              {auditDetails.typeAudit && (
                <div className="flex items-start gap-3">
                  <FileText className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Type d'audit</p>
                    <p className="text-sm font-medium" data-testid="text-audit-type">
                      {auditDetails.typeAudit.typeAudit}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">Type d'inspection</p>
                  <div className="mt-1" data-testid="text-inspection-type">
                    {getStatusBadge(auditDetails.statutAudit)}
                  </div>
                </div>
              </div>

              {auditDetails.typeVisite && (
                <div className="flex items-start gap-3">
                  <ClipboardList className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Type de visite</p>
                    <p className="text-sm font-medium" data-testid="text-type-visite">
                      {auditDetails.typeVisite === "A" ? "Annoncée" : "Non annoncée"}
                    </p>
                  </div>
                </div>
              )}

              {auditDetails.laboratoire && (
                <div className="flex items-start gap-3">
                  <FlaskConical className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Laboratoire</p>
                    <p className="text-sm font-medium" data-testid="text-laboratoire">
                      {auditDetails.laboratoire}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {auditDetails.observations && (
              <>
                <Separator />
                <div>
                  <p className="text-xs text-muted-foreground mb-2">Observations</p>
                  <p className="text-sm" data-testid="text-observations">{auditDetails.observations}</p>
                </div>
              </>
            )}

            {auditDetails.latitude && auditDetails.longitude && (
              <>
                <Separator />
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Coordonnées GPS</p>
                    <p className="text-sm font-mono" data-testid="text-coordinates">
                      {parseFloat(auditDetails.latitude).toFixed(6)}, {parseFloat(auditDetails.longitude).toFixed(6)}
                    </p>
                  </div>
                </div>
              </>
            )}

            {auditDetails.auditeurs && auditDetails.auditeurs.length > 0 && (
              <>
                <Separator />
                <div>
                  <p className="text-xs text-muted-foreground mb-2">Auditeurs assignés</p>
                  <div className="flex flex-wrap gap-2">
                    {auditDetails.auditeurs.map((auditeur) => (
                      <Badge key={auditeur.id} variant="outline" data-testid={`badge-auditeur-${auditeur.id}`}>
                        <User className="w-3 h-3 mr-1" />
                        {auditeur.prenom} {auditeur.nom} ({auditeur.code})
                      </Badge>
                    ))}
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Informations d'échantillonnage */}
        {(auditDetails.echantillonnage || auditDetails.nombreEchantillons || auditDetails.produit || 
          auditDetails.laboratoire || auditDetails.substanceRecherche || auditDetails.multiresidue || 
          auditDetails.dateEchantillonnage || auditDetails.typeEchantillon) && (
          <Card className="mb-4 md:mb-6">
            <CardHeader className="p-4 md:p-6 pb-3">
              <CardTitle className="text-base md:text-lg flex items-center gap-2">
                <TestTube className="w-5 h-5" />
                Informations d'échantillonnage
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 md:p-6 md:pt-0 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {auditDetails.echantillonnage && (
                  <div className="flex items-start gap-3">
                    <TestTube className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-muted-foreground">Échantillon</p>
                      <p className="text-sm font-medium" data-testid="text-echantillon">
                        {auditDetails.echantillonnage}
                      </p>
                    </div>
                  </div>
                )}

                {auditDetails.nombreEchantillons && (
                  <div className="flex items-start gap-3">
                    <Hash className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-muted-foreground">Nombre d'échantillons</p>
                      <p className="text-sm font-medium" data-testid="text-nombre-echantillons">
                        {auditDetails.nombreEchantillons}
                      </p>
                    </div>
                  </div>
                )}

                {auditDetails.produit && (
                  <div className="flex items-start gap-3">
                    <Package className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-muted-foreground">Produit</p>
                      <p className="text-sm font-medium" data-testid="text-produit">
                        {auditDetails.produit}
                      </p>
                    </div>
                  </div>
                )}

                {auditDetails.laboratoire && (
                  <div className="flex items-start gap-3">
                    <FlaskConical className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-muted-foreground">Laboratoire</p>
                      <p className="text-sm font-medium" data-testid="text-echantillon-laboratoire">
                        {auditDetails.laboratoire}
                      </p>
                    </div>
                  </div>
                )}

                {auditDetails.substanceRecherche && (
                  <div className="flex items-start gap-3">
                    <FlaskConical className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-muted-foreground">Substance à rechercher</p>
                      <p className="text-sm font-medium" data-testid="text-substance-recherche">
                        {auditDetails.substanceRecherche}
                      </p>
                    </div>
                  </div>
                )}

                {auditDetails.multiresidue && (
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-muted-foreground">Multirésidu</p>
                      <Badge variant={auditDetails.multiresidue === "oui" ? "default" : "secondary"} data-testid="badge-multiresidue">
                        {auditDetails.multiresidue === "oui" ? "Oui" : "Non"}
                      </Badge>
                    </div>
                  </div>
                )}

                {auditDetails.dateEchantillonnage && (
                  <div className="flex items-start gap-3">
                    <Calendar className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-muted-foreground">Date d'échantillonnage</p>
                      <p className="text-sm font-medium" data-testid="text-date-echantillonnage">
                        {format(new Date(auditDetails.dateEchantillonnage), "dd MMMM yyyy", { locale: fr })}
                      </p>
                    </div>
                  </div>
                )}

                {auditDetails.typeEchantillon && (
                  <div className="flex items-start gap-3">
                    <ClipboardList className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-muted-foreground">Type d'échantillon</p>
                      <Badge variant="outline" data-testid="badge-type-echantillon">
                        {auditDetails.typeEchantillon === "ppca" ? "PPCA" : "Auditeur"}
                      </Badge>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Informations de l'opérateur */}
        {auditDetails.operateur && (
          <Card className="mb-4 md:mb-6">
            <CardHeader className="p-4 md:p-6 pb-3">
              <CardTitle className="text-base md:text-lg flex items-center gap-2">
                <Building2 className="w-5 h-5" />
                Informations de l'opérateur
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 md:p-6 md:pt-0 space-y-4">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <p className="text-xs text-muted-foreground">Nom de l'opérateur</p>
                  <p className="text-base font-semibold" data-testid="text-operateur-nom">
                    {auditDetails.operateur.nomOperateur}
                  </p>
                  <p className="text-sm text-muted-foreground font-mono" data-testid="text-operateur-code">
                    Code: {auditDetails.operateur.code}
                  </p>
                </div>
                <div className="flex gap-2">
                  {getRiskBadge(auditDetails.operateur.riskLevel)}
                </div>
              </div>

              <Separator />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Adresse</p>
                    <p className="text-sm" data-testid="text-operateur-adresse">
                      {auditDetails.operateur.adresse}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {auditDetails.operateur.zipCode && `${auditDetails.operateur.zipCode} `}
                      {auditDetails.operateur.city}
                      {auditDetails.operateur.governorate && `, ${auditDetails.operateur.governorate}`}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Téléphone</p>
                    <p className="text-sm" data-testid="text-operateur-telephone">
                      {auditDetails.operateur.telephone}
                    </p>
                    {auditDetails.operateur.fax && (
                      <p className="text-xs text-muted-foreground">
                        Fax: {auditDetails.operateur.fax}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Email</p>
                    <p className="text-sm" data-testid="text-operateur-email">
                      {auditDetails.operateur.courriel}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <FileText className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Programme de certification</p>
                    <p className="text-sm" data-testid="text-operateur-programme">
                      {auditDetails.operateur.certificateProgramme}
                    </p>
                  </div>
                </div>
              </div>

              <Separator />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground">Activité</p>
                  <p className="text-sm" data-testid="text-operateur-activite">
                    <span className="font-mono font-semibold">{auditDetails.operateur.activite}</span> - {getActivityLabel(auditDetails.operateur.activite)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-muted-foreground">Déjà certifié</p>
                  <p className="text-sm">
                    {auditDetails.operateur.alreadyCertified === "yes" ? "Oui" : "Non"}
                  </p>
                </div>

                {auditDetails.operateur.dateSignatureContrat && (
                  <div>
                    <p className="text-xs text-muted-foreground">Date de signature du contrat</p>
                    <p className="text-sm">
                      {format(new Date(auditDetails.operateur.dateSignatureContrat), "dd MMMM yyyy", { locale: fr })}
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Informations du site */}
        {auditDetails.site && (
          <Card className="mb-4 md:mb-6">
            <CardHeader className="p-4 md:p-6 pb-3">
              <CardTitle className="text-base md:text-lg flex items-center gap-2">
                <Map className="w-5 h-5" />
                Site d'audit
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 md:p-6 md:pt-0 space-y-4">
              <div>
                <p className="text-xs text-muted-foreground">Nom du site</p>
                <p className="text-base font-semibold" data-testid="text-site-nom">
                  {auditDetails.site.nomSite}
                </p>
              </div>

              {auditDetails.site.adresse && (
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Adresse</p>
                    <p className="text-sm" data-testid="text-site-adresse">
                      {auditDetails.site.adresse}
                      {auditDetails.site.province && `, ${auditDetails.site.province}`}
                    </p>
                  </div>
                </div>
              )}

              {auditDetails.site.latitude && auditDetails.site.longitude && (
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Coordonnées GPS du site</p>
                    <p className="text-sm font-mono" data-testid="text-site-coordinates">
                      {parseFloat(auditDetails.site.latitude).toFixed(6)}, {parseFloat(auditDetails.site.longitude).toFixed(6)}
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
      
      <MobileNav />
    </div>
  );
}
