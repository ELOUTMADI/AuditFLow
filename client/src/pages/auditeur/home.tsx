import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { 
  Calendar, 
  MapPin, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight, 
  User,
  Building2,
  FileCheck,
  ClipboardList,
  Search,
  RefreshCw
} from "lucide-react";
import type { Audit } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import { Skeleton } from "@/components/ui/skeleton";
import { format, isAfter, isBefore, startOfDay } from "date-fns";
import { fr } from "date-fns/locale";
import { MobileNav } from "@/components/auditeur/mobile-nav";

interface AuditWithDetails extends Audit {
  operateur?: {
    raisonSociale: string;
    codeOperateur: string;
  };
  site?: {
    nomSite: string;
    ville: string;
  };
}

export default function AuditeurHomePage() {
  const { user } = useAuth();
  const [filter, setFilter] = useState<string>("tous");
  const [showCompleted, setShowCompleted] = useState(false);

  const { data: audits, isLoading, refetch, isRefetching } = useQuery<AuditWithDetails[]>({
    queryKey: ["/api/auditeurs/me/audits"],
  });

  const pendingAudits = audits?.filter(a => !a.dateExecution) || [];
  const completedAudits = audits?.filter(a => a.dateExecution) || [];

  const filteredAudits = (showCompleted ? completedAudits : pendingAudits)?.filter((a) => {
    if (filter === "tous") return true;
    return a.statutAudit === filter;
  });

  const stats = {
    total: pendingAudits.length,
    completed: completedAudits.length,
    late: pendingAudits.filter(a => isBefore(new Date(a.dateAudit), startOfDay(new Date()))).length,
    today: pendingAudits.filter(a => {
      const auditDate = startOfDay(new Date(a.dateAudit));
      const today = startOfDay(new Date());
      return auditDate.getTime() === today.getTime();
    }).length,
  };

  const getStatusBadge = (statut: string) => {
    const variants: Record<string, { label: string; className: string; icon: typeof Calendar }> = {
      "new operator": { label: "Nouvel opérateur", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300 border-blue-200 dark:border-blue-800", icon: User },
      "variation": { label: "Variation", className: "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300 border-amber-200 dark:border-amber-800", icon: RefreshCw },
      "phase de surveillance": { label: "Surveillance", className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800", icon: Search },
      "investigation": { label: "Investigation", className: "bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300 border-purple-200 dark:border-purple-800", icon: ClipboardList },
    };
    const variant = variants[statut] || variants["new operator"];
    return (
      <Badge variant="outline" className={`${variant.className} text-xs font-medium`}>
        {variant.label}
      </Badge>
    );
  };

  const isLate = (date: Date) => {
    return isBefore(new Date(date), startOfDay(new Date()));
  };

  const isToday = (date: Date) => {
    const auditDate = startOfDay(new Date(date));
    const today = startOfDay(new Date());
    return auditDate.getTime() === today.getTime();
  };

  return (
    <div className="min-h-screen bg-muted/30 pb-24">
      {/* Header Section */}
      <div className="bg-background border-b">
        <div className="container mx-auto px-4 py-5 md:py-6 max-w-4xl">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl md:text-2xl font-semibold text-foreground">
                Bonjour, {user?.firstName || "Auditeur"}
              </h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                {format(new Date(), "EEEE d MMMM yyyy", { locale: fr })}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => refetch()}
              disabled={isRefetching}
              data-testid="button-refresh"
            >
              <RefreshCw className={`w-4 h-4 ${isRefetching ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-4 md:py-6 max-w-4xl">
        {/* Stats Overview */}
        <div className="grid grid-cols-4 gap-2 md:gap-3 mb-5">
          <button 
            onClick={() => { setShowCompleted(false); setFilter("tous"); }}
            className={`p-3 md:p-4 rounded-xl text-center transition-all ${
              !showCompleted && filter === "tous"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "bg-background border hover-elevate"
            }`}
            data-testid="stat-pending"
          >
            <div className="text-2xl md:text-3xl font-bold">{stats.total}</div>
            <div className="text-[10px] md:text-xs mt-1 opacity-80">En attente</div>
          </button>

          <button 
            onClick={() => { setShowCompleted(false); setFilter("tous"); }}
            className={`p-3 md:p-4 rounded-xl text-center transition-all ${
              stats.today > 0 
                ? "bg-amber-500 text-white" 
                : "bg-background border"
            }`}
            data-testid="stat-today"
          >
            <div className="text-2xl md:text-3xl font-bold">{stats.today}</div>
            <div className="text-[10px] md:text-xs mt-1 opacity-80">Aujourd'hui</div>
          </button>

          <button 
            onClick={() => { setShowCompleted(false); setFilter("tous"); }}
            className={`p-3 md:p-4 rounded-xl text-center transition-all ${
              stats.late > 0 
                ? "bg-red-500 text-white" 
                : "bg-background border"
            }`}
            data-testid="stat-late"
          >
            <div className="text-2xl md:text-3xl font-bold">{stats.late}</div>
            <div className="text-[10px] md:text-xs mt-1 opacity-80">En retard</div>
          </button>

          <button 
            onClick={() => { setShowCompleted(true); setFilter("tous"); }}
            className={`p-3 md:p-4 rounded-xl text-center transition-all ${
              showCompleted
                ? "bg-emerald-500 text-white"
                : "bg-background border hover-elevate"
            }`}
            data-testid="stat-completed"
          >
            <div className="text-2xl md:text-3xl font-bold">{stats.completed}</div>
            <div className="text-[10px] md:text-xs mt-1 opacity-80">Terminés</div>
          </button>
        </div>

        {/* Section Title with Tabs */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base md:text-lg font-semibold">
            {showCompleted ? "Audits terminés" : "Audits à réaliser"}
          </h2>
          <span className="text-xs text-muted-foreground">
            {filteredAudits?.length || 0} audit(s)
          </span>
        </div>

        {/* Filter Pills */}
        {!showCompleted && (
          <div className="flex gap-2 mb-4 overflow-x-auto pb-2 scrollbar-hide -mx-1 px-1">
            {[
              { value: "tous", label: "Tous" },
              { value: "new operator", label: "Nouvel op." },
              { value: "variation", label: "Variation" },
              { value: "phase de surveillance", label: "Surveillance" },
              { value: "investigation", label: "Investigation" },
            ].map((tab) => (
              <Button
                key={tab.value}
                variant={filter === tab.value ? "default" : "outline"}
                size="sm"
                className="whitespace-nowrap text-xs h-8"
                onClick={() => setFilter(tab.value)}
                data-testid={`filter-${tab.value}`}
              >
                {tab.label}
              </Button>
            ))}
          </div>
        )}

        {/* Audits List */}
        <div className="space-y-3">
          {isLoading ? (
            [...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-36 w-full rounded-xl" />
            ))
          ) : filteredAudits && filteredAudits.length > 0 ? (
            filteredAudits.map((audit) => (
              <Link 
                key={audit.id} 
                href={`/auditeur/audit/${audit.id}`}
                className="block"
              >
                <Card 
                  className={`overflow-hidden hover-elevate active-elevate-2 transition-all cursor-pointer ${
                    audit.dateExecution 
                      ? "border-emerald-200 dark:border-emerald-900/50" 
                      : isLate(audit.dateAudit) 
                        ? "border-red-200 dark:border-red-900/50"
                        : isToday(audit.dateAudit)
                          ? "border-amber-200 dark:border-amber-900/50"
                          : ""
                  }`}
                  data-testid={`card-audit-${audit.id}`}
                >
                  {/* Status Bar */}
                  <div className={`h-1 ${
                    audit.dateExecution 
                      ? "bg-emerald-500" 
                      : isLate(audit.dateAudit) 
                        ? "bg-red-500"
                        : isToday(audit.dateAudit)
                          ? "bg-amber-500"
                          : "bg-primary/30"
                  }`} />
                  
                  <CardContent className="p-4">
                    {/* Header Row */}
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-2">
                          {getStatusBadge(audit.statutAudit)}
                          {audit.dateExecution ? (
                            <Badge variant="outline" className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 text-xs">
                              <CheckCircle2 className="w-3 h-3 mr-1" />
                              Terminé
                            </Badge>
                          ) : isLate(audit.dateAudit) ? (
                            <Badge variant="outline" className="bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300 border-red-200 dark:border-red-800 text-xs">
                              <AlertCircle className="w-3 h-3 mr-1" />
                              En retard
                            </Badge>
                          ) : isToday(audit.dateAudit) && (
                            <Badge variant="outline" className="bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300 border-amber-200 dark:border-amber-800 text-xs">
                              <Clock className="w-3 h-3 mr-1" />
                              Aujourd'hui
                            </Badge>
                          )}
                        </div>
                        
                        {/* Audit Code */}
                        <p className="font-mono text-xs text-muted-foreground mb-1">
                          {audit.code}
                        </p>
                      </div>
                      
                      <Button 
                        variant="ghost"
                        size="icon"
                        className="shrink-0 text-muted-foreground"
                        data-testid={`button-view-audit-${audit.id}`}
                      >
                        <ArrowRight className="w-4 h-4" />
                      </Button>
                    </div>

                    {/* Main Content */}
                    <div className="space-y-2">
                      {/* Operator */}
                      {audit.operateur && (
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-muted-foreground shrink-0" />
                          <span className="text-sm font-medium truncate">
                            {audit.operateur.raisonSociale}
                          </span>
                          <span className="text-xs text-muted-foreground font-mono">
                            ({audit.operateur.codeOperateur})
                          </span>
                        </div>
                      )}

                      {/* Site */}
                      {audit.site && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <MapPin className="w-4 h-4 shrink-0" />
                          <span className="text-sm truncate">
                            {audit.site.nomSite}
                            {audit.site.ville && `, ${audit.site.ville}`}
                          </span>
                        </div>
                      )}

                      {/* Date */}
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Calendar className="w-4 h-4 shrink-0" />
                        <span className="text-sm">
                          {format(new Date(audit.dateAudit), "EEE d MMM yyyy 'à' HH:mm", { locale: fr })}
                        </span>
                      </div>
                    </div>

                    {/* Observations Preview */}
                    {audit.observations && (
                      <div className="mt-3 pt-3 border-t">
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {audit.observations}
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </Link>
            ))
          ) : (
            <Card className="border-dashed">
              <CardContent className="p-8 md:p-12 text-center">
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                  <FileCheck className="w-6 h-6 text-muted-foreground" />
                </div>
                <h3 className="text-base font-medium mb-1">
                  {showCompleted ? "Aucun audit terminé" : "Aucun audit à réaliser"}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {showCompleted 
                    ? "Vos audits terminés apparaîtront ici" 
                    : filter !== "tous" 
                      ? `Aucun audit de type "${filter}" en attente`
                      : "Vous n'avez pas d'audits assignés pour le moment"
                  }
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
      
      <MobileNav />
    </div>
  );
}
