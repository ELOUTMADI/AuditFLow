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
import { AuditeurHeader } from "@/components/auditeur/auditeur-header";
import { GPSTracker } from "@/components/auditeur/gps-tracker";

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
      <AuditeurHeader
        title={`Bonjour, ${user?.firstName || "Auditeur"}`}
        subtitle={format(new Date(), "EEEE d MMMM yyyy", { locale: fr })}
        onRefresh={() => refetch()}
        isRefreshing={isRefetching}
      />

      <div className="container mx-auto px-4 py-4 md:py-6 max-w-4xl">
        {/* GPS Tracker */}
        <div className="mb-5">
          <GPSTracker />
        </div>

        {/* Stats Overview - Enhanced Design */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
          <button 
            onClick={() => { setShowCompleted(false); setFilter("tous"); }}
            className={`p-4 rounded-xl text-center transition-all ${
              !showCompleted && filter === "tous"
                ? "bg-gradient-to-br from-primary to-primary/80 text-primary-foreground shadow-lg"
                : "bg-background border hover-elevate"
            }`}
            data-testid="stat-pending"
          >
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center mx-auto mb-2">
              <ClipboardList className={`w-5 h-5 ${!showCompleted && filter === "tous" ? "text-white" : "text-primary"}`} />
            </div>
            <div className="text-2xl font-bold">{stats.total}</div>
            <div className="text-[11px] mt-0.5 opacity-80">En attente</div>
          </button>

          <button 
            onClick={() => { setShowCompleted(false); setFilter("tous"); }}
            className={`p-4 rounded-xl text-center transition-all ${
              stats.today > 0 
                ? "bg-gradient-to-br from-amber-500 to-amber-600 text-white shadow-lg" 
                : "bg-background border hover-elevate"
            }`}
            data-testid="stat-today"
          >
            <div className={`w-10 h-10 rounded-full ${stats.today > 0 ? "bg-white/20" : "bg-amber-500/10"} flex items-center justify-center mx-auto mb-2`}>
              <Clock className={`w-5 h-5 ${stats.today > 0 ? "text-white" : "text-amber-500"}`} />
            </div>
            <div className="text-2xl font-bold">{stats.today}</div>
            <div className="text-[11px] mt-0.5 opacity-80">Aujourd'hui</div>
          </button>

          <button 
            onClick={() => { setShowCompleted(false); setFilter("tous"); }}
            className={`p-4 rounded-xl text-center transition-all ${
              stats.late > 0 
                ? "bg-gradient-to-br from-red-500 to-red-600 text-white shadow-lg" 
                : "bg-background border hover-elevate"
            }`}
            data-testid="stat-late"
          >
            <div className={`w-10 h-10 rounded-full ${stats.late > 0 ? "bg-white/20" : "bg-red-500/10"} flex items-center justify-center mx-auto mb-2`}>
              <AlertCircle className={`w-5 h-5 ${stats.late > 0 ? "text-white" : "text-red-500"}`} />
            </div>
            <div className="text-2xl font-bold">{stats.late}</div>
            <div className="text-[11px] mt-0.5 opacity-80">En retard</div>
          </button>

          <button 
            onClick={() => { setShowCompleted(true); setFilter("tous"); }}
            className={`p-4 rounded-xl text-center transition-all ${
              showCompleted
                ? "bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-lg"
                : "bg-background border hover-elevate"
            }`}
            data-testid="stat-completed"
          >
            <div className={`w-10 h-10 rounded-full ${showCompleted ? "bg-white/20" : "bg-emerald-500/10"} flex items-center justify-center mx-auto mb-2`}>
              <CheckCircle2 className={`w-5 h-5 ${showCompleted ? "text-white" : "text-emerald-500"}`} />
            </div>
            <div className="text-2xl font-bold">{stats.completed}</div>
            <div className="text-[11px] mt-0.5 opacity-80">Terminés</div>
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
            filteredAudits.map((audit) => {
              const statusColor = audit.dateExecution 
                ? "emerald" 
                : isLate(audit.dateAudit) 
                  ? "red"
                  : isToday(audit.dateAudit)
                    ? "amber"
                    : "primary";
              
              return (
                <Link 
                  key={audit.id} 
                  href={`/auditeur/audit/${audit.id}`}
                  className="block"
                >
                  <Card 
                    className="overflow-hidden hover-elevate active-elevate-2 transition-all cursor-pointer group"
                    data-testid={`card-audit-${audit.id}`}
                  >
                    <CardContent className="p-0">
                      <div className="flex">
                        {/* Color Strip */}
                        <div className={`w-1.5 shrink-0 ${
                          statusColor === "emerald" ? "bg-emerald-500" :
                          statusColor === "red" ? "bg-red-500" :
                          statusColor === "amber" ? "bg-amber-500" :
                          "bg-primary/40"
                        }`} />
                        
                        <div className="flex-1 p-4">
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
                              <p className="font-mono text-xs text-muted-foreground">
                                {audit.code}
                              </p>
                            </div>
                            
                            <div className="w-9 h-9 rounded-lg bg-muted/50 flex items-center justify-center shrink-0 group-hover:bg-primary/10 transition-colors">
                              <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                            </div>
                          </div>

                          {/* Operator Name - Prominent */}
                          {audit.operateur && (
                            <p className="font-semibold text-sm mb-2 truncate">
                              {audit.operateur.raisonSociale}
                            </p>
                          )}

                          {/* Info Grid */}
                          <div className="grid grid-cols-2 gap-2">
                            {audit.site && (
                              <div className="flex items-center gap-1.5 text-muted-foreground">
                                <MapPin className="w-3.5 h-3.5 shrink-0" />
                                <span className="text-xs truncate">
                                  {audit.site.nomSite}
                                </span>
                              </div>
                            )}
                            
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                              <Calendar className="w-3.5 h-3.5 shrink-0" />
                              <span className="text-xs">
                                {format(new Date(audit.dateAudit), "d MMM 'à' HH:mm", { locale: fr })}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })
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
