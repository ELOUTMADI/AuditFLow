import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  ClipboardCheck, 
  Clock, 
  AlertTriangle, 
  TrendingUp,
  Users,
  FileCheck,
  Timer,
  AlertCircle,
  CheckCircle2,
  BarChart3,
  Activity
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";

type AuditeurKPI = {
  id: string;
  nom: string;
  email: string;
  auditsTermines: number;
  auditsEnCours: number;
  tauxRespectDelais: number;
  delaiMoyenDeclaration: number;
  auditsEnRetard: number;
};

type ReviewerKPI = {
  id: string;
  nom: string;
  email: string;
  reviewsTraites: number;
  tauxRespectDelais: number;
  delaiMoyenTraitement: number;
};

type KPIData = {
  auditeur: {
    auditsTermines: number;
    auditsTerminesCeMois: number;
    tauxRespectDelais: number;
    delaiMoyenDeclaration: number;
    auditsEnRetard: number;
    auditsParMois: Record<string, number>;
  };
  reviewer: {
    reviewsTraites: number;
    reviewsTraitesCeMois: number;
    tauxRespectDelais: number;
    delaiMoyenTraitement: number;
    reviewsEnAttente: number;
    reviewsEnRetard: number;
  };
  global: {
    tauxConformiteGlobal: number;
    chargeParAuditeur: Array<{
      id: string;
      nom: string;
      enCours: number;
      termines: number;
      total: number;
    }>;
    tendanceMensuelle: Array<{
      mois: string;
      audits: number;
      reviews: number;
    }>;
    alertesDelais: {
      auditeursProchesEcheance: number;
      reviewersProchesEcheance: number;
      auditsNonAssignes: number;
    };
  };
  kpisParAuditeur: AuditeurKPI[];
  kpisParReviewer: ReviewerKPI[];
  reviewsEnAttenteGlobal: number;
};

const monthNames: Record<string, string> = {
  "01": "Jan", "02": "Fév", "03": "Mar", "04": "Avr",
  "05": "Mai", "06": "Juin", "07": "Juil", "08": "Août",
  "09": "Sep", "10": "Oct", "11": "Nov", "12": "Déc"
};

function formatMonth(monthKey: string): string {
  const [year, month] = monthKey.split("-");
  return `${monthNames[month]} ${year.slice(2)}`;
}

export default function AdminDashboard() {
  const { data: kpi, isLoading } = useQuery<KPIData>({
    queryKey: ["/api/admin/kpi"],
  });

  const totalAlertes = kpi ? 
    (kpi.global.alertesDelais.auditeursProchesEcheance + kpi.global.alertesDelais.reviewersProchesEcheance) : 0;
  const auditsNonAssignes = kpi?.global.alertesDelais.auditsNonAssignes || 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold mb-1">Tableau de bord KPI</h1>
        <p className="text-xs text-muted-foreground">
          Indicateurs clés de performance pour le suivi des audits et reviews
        </p>
      </div>

      {/* Alertes */}
      {(totalAlertes > 0 || auditsNonAssignes > 0) && (
        <div className="space-y-2">
          {totalAlertes > 0 && (
            <Card className="border-amber-200 bg-amber-50 dark:bg-amber-950 dark:border-amber-800">
              <CardContent className="py-3">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="h-5 w-5 text-amber-600" />
                  <div className="text-sm">
                    <span className="font-medium text-amber-800 dark:text-amber-200">
                      {totalAlertes} échéance(s) proche(s)
                    </span>
                    <span className="text-amber-700 dark:text-amber-300 ml-2">
                      ({kpi?.global.alertesDelais.auditeursProchesEcheance} auditeurs, {kpi?.global.alertesDelais.reviewersProchesEcheance} reviewers)
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
          {auditsNonAssignes > 0 && (
            <Card className="border-blue-200 bg-blue-50 dark:bg-blue-950 dark:border-blue-800">
              <CardContent className="py-3">
                <div className="flex items-center gap-3">
                  <Users className="h-5 w-5 text-blue-600" />
                  <div className="text-sm">
                    <span className="font-medium text-blue-800 dark:text-blue-200">
                      {auditsNonAssignes} audit(s) sans auditeur assigné
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* KPIs Globaux */}
      <div>
        <h2 className="text-sm font-semibold text-muted-foreground mb-3 flex items-center gap-2">
          <Activity className="h-4 w-4" />
          Indicateurs Globaux
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="hover-elevate" data-testid="stat-taux-conformite">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Taux de Conformité Global
              </CardTitle>
              <div className="w-10 h-10 rounded-md bg-emerald-50 dark:bg-emerald-950 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-20" />
              ) : (
                <div>
                  <div className="text-2xl font-bold">{kpi?.global.tauxConformiteGlobal || 0}%</div>
                  <Progress 
                    value={kpi?.global.tauxConformiteGlobal || 0} 
                    className="mt-2 h-2"
                  />
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="hover-elevate" data-testid="stat-audits-retard">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Audits en Retard
              </CardTitle>
              <div className="w-10 h-10 rounded-md bg-red-50 dark:bg-red-950 flex items-center justify-center">
                <AlertCircle className="w-5 h-5 text-red-600" />
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <div className="text-2xl font-bold text-red-600">
                  {kpi?.auditeur.auditsEnRetard || 0}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="hover-elevate" data-testid="stat-reviews-retard">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Reviews en Retard
              </CardTitle>
              <div className="w-10 h-10 rounded-md bg-orange-50 dark:bg-orange-950 flex items-center justify-center">
                <AlertCircle className="w-5 h-5 text-orange-600" />
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <div className="text-2xl font-bold text-orange-600">
                  {kpi?.reviewer.reviewsEnRetard || 0}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* KPIs Auditeurs */}
      <div>
        <h2 className="text-sm font-semibold text-muted-foreground mb-3 flex items-center gap-2">
          <ClipboardCheck className="h-4 w-4" />
          Performance Auditeurs
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="hover-elevate" data-testid="stat-audits-termines">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Audits Réalisés
              </CardTitle>
              <div className="w-10 h-10 rounded-md bg-blue-50 dark:bg-blue-950 flex items-center justify-center">
                <ClipboardCheck className="w-5 h-5 text-blue-600" />
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <div>
                  <div className="text-2xl font-bold">{kpi?.auditeur.auditsTermines || 0}</div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {kpi?.auditeur.auditsTerminesCeMois || 0} ce mois
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="hover-elevate" data-testid="stat-taux-delais-auditeur">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Taux Respect Délais
              </CardTitle>
              <div className="w-10 h-10 rounded-md bg-green-50 dark:bg-green-950 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-green-600" />
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-20" />
              ) : (
                <div>
                  <div className="text-2xl font-bold">{kpi?.auditeur.tauxRespectDelais || 0}%</div>
                  <Progress 
                    value={kpi?.auditeur.tauxRespectDelais || 0} 
                    className="mt-2 h-2"
                  />
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="hover-elevate" data-testid="stat-delai-moyen-declaration">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Délai Moyen Déclaration
              </CardTitle>
              <div className="w-10 h-10 rounded-md bg-purple-50 dark:bg-purple-950 flex items-center justify-center">
                <Timer className="w-5 h-5 text-purple-600" />
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <div>
                  <div className="text-2xl font-bold">{kpi?.auditeur.delaiMoyenDeclaration || 0}</div>
                  <p className="text-xs text-muted-foreground mt-1">jours</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="hover-elevate" data-testid="stat-audits-en-retard">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Audits en Retard
              </CardTitle>
              <div className="w-10 h-10 rounded-md bg-red-50 dark:bg-red-950 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <div className="text-2xl font-bold text-red-600">
                  {kpi?.auditeur.auditsEnRetard || 0}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* KPIs Reviewers */}
      <div>
        <h2 className="text-sm font-semibold text-muted-foreground mb-3 flex items-center gap-2">
          <FileCheck className="h-4 w-4" />
          Performance Reviewers
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <Card className="hover-elevate" data-testid="stat-reviews-traites">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Reviews Traités
              </CardTitle>
              <div className="w-10 h-10 rounded-md bg-indigo-50 dark:bg-indigo-950 flex items-center justify-center">
                <FileCheck className="w-5 h-5 text-indigo-600" />
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <div>
                  <div className="text-2xl font-bold">{kpi?.reviewer.reviewsTraites || 0}</div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {kpi?.reviewer.reviewsTraitesCeMois || 0} ce mois
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="hover-elevate" data-testid="stat-taux-delais-reviewer">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Taux Respect Délais
              </CardTitle>
              <div className="w-10 h-10 rounded-md bg-teal-50 dark:bg-teal-950 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-teal-600" />
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-20" />
              ) : (
                <div>
                  <div className="text-2xl font-bold">{kpi?.reviewer.tauxRespectDelais || 0}%</div>
                  <Progress 
                    value={kpi?.reviewer.tauxRespectDelais || 0} 
                    className="mt-2 h-2"
                  />
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="hover-elevate" data-testid="stat-delai-moyen-review">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Délai Moyen Traitement
              </CardTitle>
              <div className="w-10 h-10 rounded-md bg-cyan-50 dark:bg-cyan-950 flex items-center justify-center">
                <Clock className="w-5 h-5 text-cyan-600" />
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <div>
                  <div className="text-2xl font-bold">{kpi?.reviewer.delaiMoyenTraitement || 0}</div>
                  <p className="text-xs text-muted-foreground mt-1">jours</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="hover-elevate" data-testid="stat-reviews-en-attente">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Reviews en Attente
              </CardTitle>
              <div className="w-10 h-10 rounded-md bg-amber-50 dark:bg-amber-950 flex items-center justify-center">
                <Clock className="w-5 h-5 text-amber-600" />
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <div className="text-2xl font-bold text-amber-600">
                  {kpi?.reviewer.reviewsEnAttente || 0}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="hover-elevate" data-testid="stat-reviews-en-retard">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Reviews en Retard
              </CardTitle>
              <div className="w-10 h-10 rounded-md bg-red-50 dark:bg-red-950 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <div className="text-2xl font-bold text-red-600">
                  {kpi?.reviewer.reviewsEnRetard || 0}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Tendance Mensuelle et Charge de travail */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tendance Mensuelle */}
        <Card data-testid="card-tendance-mensuelle">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Tendance Mensuelle
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-2">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <Skeleton key={i} className="h-6 w-full" />
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                {kpi?.global.tendanceMensuelle.slice(-6).map((item) => (
                  <div key={item.mois} className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground w-12">
                      {formatMonth(item.mois)}
                    </span>
                    <div className="flex-1 flex items-center gap-1">
                      <div 
                        className="h-4 bg-blue-500 rounded-sm"
                        style={{ width: `${Math.max(item.audits * 8, 4)}px` }}
                      />
                      <span className="text-xs">{item.audits}</span>
                    </div>
                    <div className="flex-1 flex items-center gap-1">
                      <div 
                        className="h-4 bg-indigo-500 rounded-sm"
                        style={{ width: `${Math.max(item.reviews * 8, 4)}px` }}
                      />
                      <span className="text-xs">{item.reviews}</span>
                    </div>
                  </div>
                ))}
                <div className="flex items-center gap-4 mt-3 pt-2 border-t text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-blue-500 rounded-sm" />
                    Audits
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-indigo-500 rounded-sm" />
                    Reviews
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Charge de travail par auditeur */}
        <Card data-testid="card-charge-travail">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4" />
              Charge de Travail par Auditeur
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-8 w-full" />
                ))}
              </div>
            ) : kpi?.global.chargeParAuditeur.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun auditeur actif</p>
            ) : (
              <div className="space-y-3">
                {kpi?.global.chargeParAuditeur.slice(0, 6).map((auditeur) => (
                  <div key={auditeur.id} className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{auditeur.nom}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="text-xs">
                          {auditeur.enCours} en cours
                        </Badge>
                        <Badge variant="secondary" className="text-xs">
                          {auditeur.termines} terminés
                        </Badge>
                      </div>
                    </div>
                    <div className="text-right ml-2">
                      <span className="text-lg font-bold">{auditeur.total}</span>
                      <p className="text-xs text-muted-foreground">total</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* KPIs Individuels par Auditeur */}
      <div>
        <h2 className="text-sm font-semibold text-muted-foreground mb-3 flex items-center gap-2">
          <Users className="h-4 w-4" />
          Performance par Auditeur
        </h2>
        <Card data-testid="card-kpis-auditeurs">
          <CardContent className="pt-4">
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : !kpi?.kpisParAuditeur?.length ? (
              <p className="text-sm text-muted-foreground py-4 text-center">Aucun auditeur actif</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-muted-foreground">
                      <th className="text-left py-2 px-2 font-medium">Auditeur</th>
                      <th className="text-center py-2 px-2 font-medium">Terminés</th>
                      <th className="text-center py-2 px-2 font-medium">En cours</th>
                      <th className="text-center py-2 px-2 font-medium">Taux délais</th>
                      <th className="text-center py-2 px-2 font-medium">Délai moy.</th>
                      <th className="text-center py-2 px-2 font-medium">En retard</th>
                    </tr>
                  </thead>
                  <tbody>
                    {kpi.kpisParAuditeur.map((auditeur) => (
                      <tr key={auditeur.id} className="border-b last:border-0 hover-elevate" data-testid={`row-auditeur-${auditeur.id}`}>
                        <td className="py-3 px-2">
                          <div>
                            <p className="font-medium">{auditeur.nom}</p>
                            <p className="text-xs text-muted-foreground">{auditeur.email}</p>
                          </div>
                        </td>
                        <td className="text-center py-3 px-2">
                          <Badge variant="secondary">{auditeur.auditsTermines}</Badge>
                        </td>
                        <td className="text-center py-3 px-2">
                          <Badge variant="outline">{auditeur.auditsEnCours}</Badge>
                        </td>
                        <td className="text-center py-3 px-2">
                          <span className={auditeur.tauxRespectDelais >= 80 ? "text-green-600" : auditeur.tauxRespectDelais >= 60 ? "text-amber-600" : "text-red-600"}>
                            {auditeur.tauxRespectDelais}%
                          </span>
                        </td>
                        <td className="text-center py-3 px-2">
                          {auditeur.delaiMoyenDeclaration}j
                        </td>
                        <td className="text-center py-3 px-2">
                          {auditeur.auditsEnRetard > 0 ? (
                            <Badge className="bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400">
                              {auditeur.auditsEnRetard}
                            </Badge>
                          ) : (
                            <span className="text-green-600">0</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* KPIs Individuels par Reviewer */}
      <div>
        <h2 className="text-sm font-semibold text-muted-foreground mb-3 flex items-center gap-2">
          <FileCheck className="h-4 w-4" />
          Performance par Reviewer
        </h2>
        <Card data-testid="card-kpis-reviewers">
          <CardContent className="pt-4">
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : !kpi?.kpisParReviewer?.length ? (
              <p className="text-sm text-muted-foreground py-4 text-center">Aucun reviewer</p>
            ) : (
              <div className="space-y-3">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-muted-foreground">
                        <th className="text-left py-2 px-2 font-medium">Reviewer</th>
                        <th className="text-center py-2 px-2 font-medium">Traités</th>
                        <th className="text-center py-2 px-2 font-medium">Taux délais</th>
                        <th className="text-center py-2 px-2 font-medium">Délai moy.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {kpi.kpisParReviewer.map((reviewer) => (
                        <tr key={reviewer.id} className="border-b last:border-0 hover-elevate" data-testid={`row-reviewer-${reviewer.id}`}>
                          <td className="py-3 px-2">
                            <div>
                              <p className="font-medium">{reviewer.nom}</p>
                              <p className="text-xs text-muted-foreground">{reviewer.email}</p>
                            </div>
                          </td>
                          <td className="text-center py-3 px-2">
                            <Badge variant="secondary">{reviewer.reviewsTraites}</Badge>
                          </td>
                          <td className="text-center py-3 px-2">
                            <span className={reviewer.tauxRespectDelais >= 80 ? "text-green-600" : reviewer.tauxRespectDelais >= 60 ? "text-amber-600" : "text-red-600"}>
                              {reviewer.tauxRespectDelais}%
                            </span>
                          </td>
                          <td className="text-center py-3 px-2">
                            {reviewer.delaiMoyenTraitement}j
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {kpi.reviewsEnAttenteGlobal > 0 && (
                  <div className="flex items-center gap-2 pt-2 border-t text-sm text-muted-foreground">
                    <Clock className="h-4 w-4" />
                    <span>
                      <span className="font-medium text-amber-600">{kpi.reviewsEnAttenteGlobal}</span> review(s) en attente de traitement
                    </span>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
