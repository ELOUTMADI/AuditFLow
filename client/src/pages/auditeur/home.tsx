import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { 
  Calendar, 
  MapPin, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  ChevronRight,
  FileText,
  Building2,
  FileCheck,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Filter,
} from "lucide-react";
import type { Audit } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import { Skeleton } from "@/components/ui/skeleton";
import { format, startOfDay } from "date-fns";
import { fr } from "date-fns/locale";
import { MobileNav } from "@/components/auditeur/mobile-nav";
import { calculateAuditDeadline } from "@/lib/utils";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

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

type StatFilter = "all" | "aVenir" | "enAttente" | "enRetard" | "termines";

export default function AuditeurHomePage() {
  const { user } = useAuth();
  const [typeFilter, setTypeFilter] = useState<string>("tous");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [statFilter, setStatFilter] = useState<StatFilter>("all");
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    enRetard: true,
    aVenir: true,
    enAttente: true,
    termines: false,
  });

  const { data: audits, isLoading } = useQuery<AuditWithDetails[]>({
    queryKey: ["/api/auditeurs/me/audits"],
  });

  const availableYears = Array.from(
    new Set(audits?.map(a => new Date(a.dateAudit).getFullYear()) || [])
  ).sort((a, b) => b - a);

  const isLate = (audit: AuditWithDetails) => {
    const deadlineInfo = calculateAuditDeadline(audit.dateAudit, audit.dateExecution, audit.rapportDeclare);
    return deadlineInfo.status === "hors_delai";
  };

  const isAuditCompleted = (audit: AuditWithDetails): boolean => {
    return !!(audit.dateExecution && audit.rapportDeclare === "oui");
  };

  const isAwaitingReport = (audit: AuditWithDetails): boolean => {
    return !!(audit.dateExecution && audit.rapportDeclare !== "oui");
  };

  // Calculate stats from all audits (not filtered)
  const allAuditsStats = {
    aVenir: audits?.filter(a => !a.dateExecution && !isLate(a)).length || 0,
    enAttente: audits?.filter(a => isAwaitingReport(a)).length || 0,
    enRetard: audits?.filter(a => !a.dateExecution && isLate(a)).length || 0,
    termines: audits?.filter(a => isAuditCompleted(a)).length || 0,
  };

  // Apply filters
  const filteredAudits = audits?.filter((a) => {
    const matchesType = typeFilter === "tous" || a.statutAudit === typeFilter;
    const matchesYear = yearFilter === "all" || new Date(a.dateAudit).getFullYear().toString() === yearFilter;
    
    // Apply stat filter
    let matchesStat = true;
    if (statFilter === "aVenir") matchesStat = !a.dateExecution && !isLate(a);
    else if (statFilter === "enAttente") matchesStat = isAwaitingReport(a);
    else if (statFilter === "enRetard") matchesStat = !a.dateExecution && isLate(a);
    else if (statFilter === "termines") matchesStat = isAuditCompleted(a);
    
    return matchesType && matchesYear && matchesStat;
  }) || [];

  // Organize into groups
  const organizedAudits = {
    enRetard: filteredAudits
      .filter(a => !a.dateExecution && isLate(a))
      .sort((a, b) => new Date(b.dateAudit).getTime() - new Date(a.dateAudit).getTime()),
    aVenir: filteredAudits
      .filter(a => !a.dateExecution && !isLate(a))
      .sort((a, b) => new Date(a.dateAudit).getTime() - new Date(b.dateAudit).getTime()),
    enAttenteRapport: filteredAudits
      .filter(a => isAwaitingReport(a))
      .sort((a, b) => new Date(b.dateExecution!).getTime() - new Date(a.dateExecution!).getTime()),
    termines: filteredAudits
      .filter(a => isAuditCompleted(a))
      .sort((a, b) => new Date(b.dateExecution!).getTime() - new Date(a.dateExecution!).getTime()),
  };

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const initials = user?.firstName && user?.lastName
    ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase()
    : "AU";

  const getDeadlineDisplay = (audit: AuditWithDetails) => {
    const deadlineInfo = calculateAuditDeadline(audit.dateAudit, audit.dateExecution, audit.rapportDeclare);
    if (deadlineInfo.status === "a_temps") return null;
    
    const daysLeft = Math.ceil((deadlineInfo.deadline.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
    
    if (daysLeft < 0) {
      return { text: `${Math.abs(daysLeft)}j de retard`, color: "text-red-600 dark:text-red-400" };
    } else if (daysLeft <= 3) {
      return { text: `${daysLeft}j restant${daysLeft > 1 ? 's' : ''}`, color: "text-amber-600 dark:text-amber-400" };
    } else if (daysLeft <= 7) {
      return { text: `${daysLeft}j restants`, color: "text-blue-600 dark:text-blue-400" };
    }
    return { text: format(deadlineInfo.deadline, "d MMM", { locale: fr }), color: "text-muted-foreground" };
  };

  const renderAuditCard = (audit: AuditWithDetails) => {
    const deadline = getDeadlineDisplay(audit);
    const isCompleted = isAuditCompleted(audit);
    const isAwaiting = isAwaitingReport(audit);
    const isOverdue = !audit.dateExecution && isLate(audit);
    
    return (
      <Link 
        key={audit.id} 
        href={`/auditeur/audit/${audit.id}`}
        className="block"
      >
        <Card 
          className={`overflow-hidden hover-elevate active-elevate-2 transition-all cursor-pointer group border-l-4 ${
            isCompleted ? "border-l-emerald-500" :
            isOverdue ? "border-l-red-500" :
            isAwaiting ? "border-l-orange-500" :
            "border-l-primary"
          }`}
          data-testid={`card-audit-${audit.id}`}
        >
          <CardContent className="p-4">
            {/* Top Row: Code + Status Badge */}
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono text-sm font-medium text-primary">
                {audit.code}
              </span>
              {isCompleted ? (
                <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300 border-0">
                  <CheckCircle2 className="w-3 h-3 mr-1" />
                  Terminé
                </Badge>
              ) : isAwaiting ? (
                <Badge className="bg-orange-100 text-orange-700 dark:bg-orange-900/50 dark:text-orange-300 border-0">
                  <FileText className="w-3 h-3 mr-1" />
                  Rapport
                </Badge>
              ) : isOverdue ? (
                <Badge className="bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300 border-0">
                  <AlertCircle className="w-3 h-3 mr-1" />
                  En retard
                </Badge>
              ) : (
                <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300 border-0">
                  <CalendarClock className="w-3 h-3 mr-1" />
                  Planifié
                </Badge>
              )}
            </div>

            {/* Operator Name - Large and prominent */}
            <h3 className="font-semibold text-base mb-2 line-clamp-1 group-hover:text-primary transition-colors">
              {audit.operateur?.raisonSociale || "Opérateur"}
            </h3>

            {/* Info Row */}
            <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
              {audit.site && (
                <div className="flex items-center gap-1.5 min-w-0">
                  <MapPin className="w-4 h-4 shrink-0 text-muted-foreground/70" />
                  <span className="truncate">{audit.site.nomSite}</span>
                </div>
              )}
            </div>

            {/* Bottom Row: Date + Deadline + Arrow */}
            <div className="flex items-center justify-between pt-2 border-t border-border/50">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5 text-sm">
                  <Calendar className="w-4 h-4 text-muted-foreground/70" />
                  <span className="text-muted-foreground">
                    {format(new Date(audit.dateAudit), "MMM yyyy", { locale: fr })}
                  </span>
                </div>
                {deadline && (
                  <div className="flex items-center gap-1.5 text-sm">
                    <Clock className="w-4 h-4 text-muted-foreground/70" />
                    <span className={deadline.color}>{deadline.text}</span>
                  </div>
                )}
              </div>
              <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
            </div>
          </CardContent>
        </Card>
      </Link>
    );
  };

  const renderSection = (
    key: string,
    title: string,
    icon: typeof AlertCircle,
    iconColor: string,
    titleColor: string,
    items: AuditWithDetails[]
  ) => {
    if (items.length === 0) return null;
    const Icon = icon;
    const isExpanded = expandedSections[key] ?? true;

    return (
      <Collapsible open={isExpanded} onOpenChange={() => toggleSection(key)}>
        <CollapsibleTrigger className="flex items-center justify-between w-full py-2 px-1 rounded-lg hover-elevate group">
          <div className="flex items-center gap-2">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${iconColor}`}>
              <Icon className="w-4 h-4" />
            </div>
            <span className={`font-semibold ${titleColor}`}>
              {title}
            </span>
            <Badge variant="secondary" className="ml-1">
              {items.length}
            </Badge>
          </div>
          {isExpanded ? (
            <ChevronUp className="w-5 h-5 text-muted-foreground" />
          ) : (
            <ChevronDown className="w-5 h-5 text-muted-foreground" />
          )}
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-3 mt-2">
          {items.map(audit => renderAuditCard(audit))}
        </CollapsibleContent>
      </Collapsible>
    );
  };

  return (
    <div className="min-h-screen bg-muted/30 pb-24">
      {/* Modern Header */}
      <div className="bg-gradient-to-br from-primary/10 via-background to-background border-b">
        <div className="container mx-auto px-4 py-6 max-w-4xl">
          <div className="flex items-center gap-4">
            <Avatar className="w-14 h-14 border-2 border-primary/20">
              <AvatarFallback className="bg-primary text-primary-foreground text-lg font-semibold">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <h1 className="text-xl font-bold text-foreground">
                Bonjour, {user?.firstName || "Auditeur"}
              </h1>
              <p className="text-sm text-muted-foreground capitalize">
                {format(new Date(), "EEEE d MMMM yyyy", { locale: fr })}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-5 max-w-4xl">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          <Card 
            className={`cursor-pointer hover-elevate active-elevate-2 transition-all ${statFilter === "aVenir" ? "ring-2 ring-primary" : ""}`}
            onClick={() => setStatFilter(statFilter === "aVenir" ? "all" : "aVenir")}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setStatFilter(statFilter === "aVenir" ? "all" : "aVenir"); } }}
            role="button"
            tabIndex={0}
            aria-pressed={statFilter === "aVenir"}
            aria-label="Filtrer les audits à venir"
            data-testid="stat-a-venir"
          >
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                  <CalendarClock className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{allAuditsStats.aVenir}</p>
                  <p className="text-xs text-muted-foreground">A venir</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card 
            className={`cursor-pointer hover-elevate active-elevate-2 transition-all ${statFilter === "enAttente" ? "ring-2 ring-primary" : ""}`}
            onClick={() => setStatFilter(statFilter === "enAttente" ? "all" : "enAttente")}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setStatFilter(statFilter === "enAttente" ? "all" : "enAttente"); } }}
            role="button"
            tabIndex={0}
            aria-pressed={statFilter === "enAttente"}
            aria-label="Filtrer les audits en attente de rapport"
            data-testid="stat-en-attente"
          >
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
                  <FileText className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{allAuditsStats.enAttente}</p>
                  <p className="text-xs text-muted-foreground">Rapports</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card 
            className={`cursor-pointer hover-elevate active-elevate-2 transition-all ${statFilter === "enRetard" ? "ring-2 ring-primary" : ""}`}
            onClick={() => setStatFilter(statFilter === "enRetard" ? "all" : "enRetard")}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setStatFilter(statFilter === "enRetard" ? "all" : "enRetard"); } }}
            role="button"
            tabIndex={0}
            aria-pressed={statFilter === "enRetard"}
            aria-label="Filtrer les audits en retard"
            data-testid="stat-en-retard"
          >
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                  <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-red-600 dark:text-red-400">{allAuditsStats.enRetard}</p>
                  <p className="text-xs text-muted-foreground">En retard</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card 
            className={`cursor-pointer hover-elevate active-elevate-2 transition-all ${statFilter === "termines" ? "ring-2 ring-primary" : ""}`}
            onClick={() => setStatFilter(statFilter === "termines" ? "all" : "termines")}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setStatFilter(statFilter === "termines" ? "all" : "termines"); } }}
            role="button"
            tabIndex={0}
            aria-pressed={statFilter === "termines"}
            aria-label="Filtrer les audits terminés"
            data-testid="stat-termines"
          >
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{allAuditsStats.termines}</p>
                  <p className="text-xs text-muted-foreground">Termines</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters Section */}
        <div className="flex items-center gap-2 mb-5 pb-2 overflow-x-auto scrollbar-hide">
          <div className="flex items-center gap-1 text-muted-foreground mr-2">
            <Filter className="w-4 h-4" />
          </div>
          {[
            { value: "tous", label: "Tous" },
            { value: "new operator", label: "Nouvel op." },
            { value: "variation", label: "Variation" },
            { value: "phase de surveillance", label: "Surveillance" },
            { value: "investigation", label: "Investigation" },
          ].map((tab) => (
            <Button
              key={tab.value}
              variant={typeFilter === tab.value ? "default" : "outline"}
              size="sm"
              className="whitespace-nowrap text-xs h-8 rounded-full"
              onClick={() => setTypeFilter(tab.value)}
              data-testid={`filter-${tab.value}`}
            >
              {tab.label}
            </Button>
          ))}
          
          <Select value={yearFilter} onValueChange={setYearFilter}>
            <SelectTrigger className="h-8 w-24 text-xs rounded-full" data-testid="filter-year">
              <SelectValue placeholder="Annee" />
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

        {/* Active filter indicator */}
        {statFilter !== "all" && (
          <div className="flex items-center gap-2 mb-4">
            <Badge variant="secondary" className="gap-1">
              Filtre: {statFilter === "aVenir" ? "A venir" : statFilter === "enAttente" ? "Rapports" : statFilter === "enRetard" ? "En retard" : "Termines"}
              <button 
                onClick={() => setStatFilter("all")} 
                className="ml-1 hover:text-destructive"
              >
                x
              </button>
            </Badge>
            <span className="text-sm text-muted-foreground">
              {filteredAudits.length} resultat(s)
            </span>
          </div>
        )}

        {/* Audits List */}
        <div className="space-y-4">
          {isLoading ? (
            [...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-32 w-full rounded-xl" />
            ))
          ) : filteredAudits.length > 0 ? (
            <>
              {renderSection(
                "enRetard",
                "En retard",
                AlertCircle,
                "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400",
                "text-red-600 dark:text-red-400",
                organizedAudits.enRetard
              )}

              {renderSection(
                "aVenir",
                "A venir",
                CalendarClock,
                "bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400",
                "text-foreground",
                organizedAudits.aVenir
              )}

              {renderSection(
                "enAttente",
                "En attente de rapport",
                FileText,
                "bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400",
                "text-orange-600 dark:text-orange-400",
                organizedAudits.enAttenteRapport
              )}

              {renderSection(
                "termines",
                "Termines",
                CheckCircle2,
                "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400",
                "text-emerald-600 dark:text-emerald-400",
                organizedAudits.termines
              )}
            </>
          ) : (
            <Card className="border-dashed">
              <CardContent className="p-10 text-center">
                <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                  <FileCheck className="w-8 h-8 text-muted-foreground" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Aucun audit</h3>
                <p className="text-sm text-muted-foreground max-w-xs mx-auto">
                  {typeFilter !== "tous" || statFilter !== "all"
                    ? "Aucun audit ne correspond aux filtres selectionnes"
                    : "Vous n'avez pas d'audits assignes pour le moment"
                  }
                </p>
                {(typeFilter !== "tous" || statFilter !== "all") && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="mt-4"
                    onClick={() => { setTypeFilter("tous"); setStatFilter("all"); }}
                  >
                    Effacer les filtres
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
      
      <MobileNav />
    </div>
  );
}
