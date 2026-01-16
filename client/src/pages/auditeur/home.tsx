import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { format, startOfDay } from "date-fns";
import { fr } from "date-fns/locale";
import { MobileNav } from "@/components/auditeur/mobile-nav";
import { AuditeurHeader } from "@/components/auditeur/auditeur-header";
import { GPSTracker } from "@/components/auditeur/gps-tracker";
import { calculateAuditDeadline } from "@/lib/utils";

interface AuditWithDetails extends Audit {
  rapportDeclare?: "oui" | "non" | null;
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
  const [yearFilter, setYearFilter] = useState<string>("all");

  const { data: audits, isLoading, refetch, isRefetching } = useQuery<AuditWithDetails[]>({
    queryKey: ["/api/auditeurs/me/audits"],
  });

  // Get available years from audits
  const availableYears = Array.from(
    new Set(audits?.map(a => new Date(a.dateAudit).getFullYear()) || [])
  ).sort((a, b) => b - a);

  // Filter all audits by type and year
  const filteredAudits = audits?.filter((a) => {
    const matchesType = filter === "tous" || a.statutAudit === filter;
    const matchesYear = yearFilter === "all" || new Date(a.dateAudit).getFullYear().toString() === yearFilter;
    return matchesType && matchesYear;
  }) || [];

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

  // Utilise le système de deadline avec les 15 jours
  const isLate = (audit: AuditWithDetails) => {
    const deadlineInfo = calculateAuditDeadline(audit.dateAudit, audit.dateExecution, audit.rapportDeclare);
    return deadlineInfo.status === "hors_delai";
  };

  const isToday = (date: Date) => {
    const auditDate = startOfDay(new Date(date));
    const today = startOfDay(new Date());
    return auditDate.getTime() === today.getTime();
  };

  // Helper to check if audit is truly completed (dateExecution + rapportDeclare === "oui")
  const isAuditCompleted = (audit: AuditWithDetails) => {
    return audit.dateExecution && audit.rapportDeclare === "oui";
  };

  // Helper to check if audit is executed but awaiting report
  const isAwaitingReport = (audit: AuditWithDetails) => {
    return audit.dateExecution && audit.rapportDeclare !== "oui";
  };

  // Organize audits into groups
  // - "Terminé" = dateExecution AND rapportDeclare === "oui"
  // - "En attente rapport" = dateExecution but rapportDeclare !== "oui"
  // - "En retard/Aujourd'hui/À venir" = NO dateExecution (not yet executed)
  const organizedAudits = {
    enRetard: filteredAudits
      .filter(a => !a.dateExecution && isLate(a))
      .sort((a, b) => new Date(b.dateAudit).getTime() - new Date(a.dateAudit).getTime()),
    aujourdhui: filteredAudits
      .filter(a => !a.dateExecution && isToday(a.dateAudit))
      .sort((a, b) => new Date(b.dateAudit).getTime() - new Date(a.dateAudit).getTime()),
    aVenir: filteredAudits
      .filter(a => !a.dateExecution && !isLate(a) && !isToday(a.dateAudit))
      .sort((a, b) => new Date(a.dateAudit).getTime() - new Date(b.dateAudit).getTime()),
    enAttenteRapport: filteredAudits
      .filter(a => isAwaitingReport(a))
      .sort((a, b) => new Date(b.dateExecution!).getTime() - new Date(a.dateExecution!).getTime()),
    termines: filteredAudits
      .filter(a => isAuditCompleted(a))
      .sort((a, b) => new Date(b.dateExecution!).getTime() - new Date(a.dateExecution!).getTime()),
  };

  const renderAuditCard = (audit: AuditWithDetails, statusColor: string) => (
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
                    {isAuditCompleted(audit) ? (
                      <Badge variant="outline" className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 text-xs">
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                        Terminé
                      </Badge>
                    ) : audit.dateExecution && audit.rapportDeclare !== "oui" ? (
                      <Badge variant="outline" className="bg-orange-100 text-orange-700 dark:bg-orange-900/50 dark:text-orange-300 border-orange-200 dark:border-orange-800 text-xs">
                        <Clock className="w-3 h-3 mr-1" />
                        En attente rapport
                      </Badge>
                    ) : isLate(audit) ? (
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

        {/* Section Title */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base md:text-lg font-semibold">Mes audits</h2>
          <span className="text-xs text-muted-foreground">
            {filteredAudits.length} audit(s)
          </span>
        </div>

        {/* Filter Pills */}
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
          
          {/* Year Filter */}
          <Select value={yearFilter} onValueChange={setYearFilter}>
            <SelectTrigger className="h-8 w-24 text-xs" data-testid="filter-year">
              <SelectValue placeholder="Année" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes</SelectItem>
              {availableYears.map((year) => (
                <SelectItem key={year} value={year.toString()}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Audits List */}
        <div className="space-y-4">
          {isLoading ? (
            [...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-36 w-full rounded-xl" />
            ))
          ) : filteredAudits && filteredAudits.length > 0 ? (
            <>
              {/* Section: En retard */}
              {organizedAudits.enRetard.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-500" />
                    <h3 className="text-sm font-semibold text-red-600 dark:text-red-400">
                      En retard ({organizedAudits.enRetard.length})
                    </h3>
                  </div>
                  <div className="space-y-2">
                    {organizedAudits.enRetard.map((audit) => renderAuditCard(audit, "red"))}
                  </div>
                </div>
              )}

              {/* Section: Aujourd'hui */}
              {organizedAudits.aujourdhui.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-500" />
                    <h3 className="text-sm font-semibold text-amber-600 dark:text-amber-400">
                      Aujourd'hui ({organizedAudits.aujourdhui.length})
                    </h3>
                  </div>
                  <div className="space-y-2">
                    {organizedAudits.aujourdhui.map((audit) => renderAuditCard(audit, "amber"))}
                  </div>
                </div>
              )}

              {/* Section: À venir */}
              {organizedAudits.aVenir.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-semibold">
                      À venir ({organizedAudits.aVenir.length})
                    </h3>
                  </div>
                  <div className="space-y-2">
                    {organizedAudits.aVenir.map((audit) => renderAuditCard(audit, "primary"))}
                  </div>
                </div>
              )}

              {/* Section: En attente rapport */}
              {organizedAudits.enAttenteRapport.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-orange-500" />
                    <h3 className="text-sm font-semibold text-orange-600 dark:text-orange-400">
                      En attente rapport ({organizedAudits.enAttenteRapport.length})
                    </h3>
                  </div>
                  <div className="space-y-2">
                    {organizedAudits.enAttenteRapport.map((audit) => renderAuditCard(audit, "orange"))}
                  </div>
                </div>
              )}

              {/* Section: Terminés */}
              {organizedAudits.termines.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    <h3 className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                      Terminés ({organizedAudits.termines.length})
                    </h3>
                  </div>
                  <div className="space-y-2">
                    {organizedAudits.termines.map((audit) => renderAuditCard(audit, "emerald"))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <Card className="border-dashed">
              <CardContent className="p-8 md:p-12 text-center">
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                  <FileCheck className="w-6 h-6 text-muted-foreground" />
                </div>
                <h3 className="text-base font-medium mb-1">Aucun audit</h3>
                <p className="text-sm text-muted-foreground">
                  {filter !== "tous" 
                    ? `Aucun audit de type "${filter}"`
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
