import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar, MapPin, Clock, CheckCircle2, AlertCircle, PlayCircle, ArrowRight, User } from "lucide-react";
import type { Audit } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { MobileNav } from "@/components/auditeur/mobile-nav";

export default function AuditeurHomePage() {
  const { user } = useAuth();
  const [filter, setFilter] = useState<string>("tous");

  const { data: audits, isLoading } = useQuery<Audit[]>({
    queryKey: ["/api/auditeurs/me/audits"],
  });

  const filteredAudits = audits?.filter((a) => {
    if (filter === "tous") return true;
    return a.statutAudit === filter;
  });

  const stats = {
    newOperator: audits?.filter(a => a.statutAudit === "new operator").length || 0,
    variation: audits?.filter(a => a.statutAudit === "variation").length || 0,
    phaseDeSurveillance: audits?.filter(a => a.statutAudit === "phase de surveillance").length || 0,
    investigation: audits?.filter(a => a.statutAudit === "investigation").length || 0,
  };

  const getStatusBadge = (statut: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      "new operator": { label: "New Operator", className: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
      "variation": { label: "Variation", className: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200" },
      "phase de surveillance": { label: "Phase de Surveillance", className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" },
      "investigation": { label: "Investigation", className: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200" },
    };
    const variant = variants[statut] || variants["new operator"];
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  const isPast = (date: Date) => {
    return new Date(date) < new Date();
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="container mx-auto px-4 py-4 md:py-6 max-w-6xl">
        {/* Header */}
        <div className="mb-4 md:mb-6">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h1 className="text-2xl md:text-3xl font-semibold mb-1">
                Bonjour, {user?.firstName || "Auditeur"} 👋
              </h1>
              <p className="text-sm md:text-base text-muted-foreground">
                Gérez vos audits assignés
              </p>
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-4 mb-4 md:mb-6">
          <Card 
            className="hover-elevate active-elevate-2 cursor-pointer transition-all" 
            onClick={() => setFilter("new operator")}
            data-testid="card-stat-new-operator"
          >
            <CardContent className="p-3 md:p-6">
              <div className="flex flex-col gap-1 md:gap-2">
                <Calendar className="w-4 h-4 md:w-5 md:h-5 text-blue-600 mb-1" />
                <div className="text-xl md:text-3xl font-bold">{stats.newOperator}</div>
                <div className="text-[10px] md:text-sm text-muted-foreground font-medium">
                  New Operator
                </div>
              </div>
            </CardContent>
          </Card>

          <Card 
            className="hover-elevate active-elevate-2 cursor-pointer transition-all" 
            onClick={() => setFilter("variation")}
            data-testid="card-stat-variation"
          >
            <CardContent className="p-3 md:p-6">
              <div className="flex flex-col gap-1 md:gap-2">
                <Clock className="w-4 h-4 md:w-5 md:h-5 text-amber-600 mb-1" />
                <div className="text-xl md:text-3xl font-bold">{stats.variation}</div>
                <div className="text-[10px] md:text-sm text-muted-foreground font-medium">
                  Variation
                </div>
              </div>
            </CardContent>
          </Card>

          <Card 
            className="hover-elevate active-elevate-2 cursor-pointer transition-all" 
            onClick={() => setFilter("phase de surveillance")}
            data-testid="card-stat-surveillance"
          >
            <CardContent className="p-3 md:p-6">
              <div className="flex flex-col gap-1 md:gap-2">
                <CheckCircle2 className="w-4 h-4 md:w-5 md:h-5 text-green-600 mb-1" />
                <div className="text-xl md:text-3xl font-bold">{stats.phaseDeSurveillance}</div>
                <div className="text-[10px] md:text-sm text-muted-foreground font-medium">
                  Surveillance
                </div>
              </div>
            </CardContent>
          </Card>

          <Card 
            className="hover-elevate active-elevate-2 cursor-pointer transition-all" 
            onClick={() => setFilter("investigation")}
            data-testid="card-stat-investigation"
          >
            <CardContent className="p-3 md:p-6">
              <div className="flex flex-col gap-1 md:gap-2">
                <AlertCircle className="w-4 h-4 md:w-5 md:h-5 text-purple-600 mb-1" />
                <div className="text-xl md:text-3xl font-bold">{stats.investigation}</div>
                <div className="text-[10px] md:text-sm text-muted-foreground font-medium">
                  Investigation
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-2 mb-4 overflow-x-auto pb-2 scrollbar-hide">
          {[
            { value: "tous", label: "Tous" },
            { value: "new operator", label: "New Operator" },
            { value: "variation", label: "Variation" },
            { value: "phase de surveillance", label: "Surveillance" },
            { value: "investigation", label: "Investigation" },
          ].map((tab) => (
            <Button
              key={tab.value}
              variant={filter === tab.value ? "default" : "outline"}
              size="sm"
              className="whitespace-nowrap"
              onClick={() => setFilter(tab.value)}
              data-testid={`filter-${tab.value}`}
            >
              {tab.label}
            </Button>
          ))}
        </div>

        {/* Audits List */}
        <div className="space-y-3">
          {isLoading ? (
            [...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-32 w-full rounded-xl" />
            ))
          ) : filteredAudits && filteredAudits.length > 0 ? (
            filteredAudits.map((audit) => (
              <Card key={audit.id} className="hover-elevate active-elevate-2 overflow-hidden" data-testid={`card-audit-${audit.id}`}>
                <CardContent className="p-0">
                  <div className="p-4 md:p-5">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          {getStatusBadge(audit.statutAudit)}
                          {isPast(audit.dateAudit) && (
                            <Badge className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
                              <AlertCircle className="w-3 h-3 mr-1" />
                              En retard
                            </Badge>
                          )}
                        </div>
                        <h3 className="font-semibold text-base md:text-lg truncate">
                          Site: {audit.idSiteAudit ? audit.idSiteAudit.substring(0, 20) + '...' : 'Non défini'}
                        </h3>
                      </div>
                      
                      <Link href={`/auditeur/audit/${audit.id}`}>
                        <Button 
                          size="sm" 
                          className="shrink-0"
                          data-testid={`button-view-audit-${audit.id}`}
                        >
                          Voir
                          <ArrowRight className="w-4 h-4 ml-1" />
                        </Button>
                      </Link>
                    </div>

                    <div className="flex flex-col gap-2 text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Calendar className="w-4 h-4 shrink-0" />
                        <span className="font-mono text-xs md:text-sm">
                          {format(new Date(audit.dateAudit), "dd/MM/yyyy à HH:mm", { locale: fr })}
                        </span>
                      </div>
                      
                      {audit.latitude && audit.longitude && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <MapPin className="w-4 h-4 shrink-0" />
                          <span className="font-mono text-xs truncate">
                            {parseFloat(audit.latitude).toFixed(6)}, {parseFloat(audit.longitude).toFixed(6)}
                          </span>
                        </div>
                      )}
                    </div>

                    {audit.observations && (
                      <p className="text-sm text-muted-foreground line-clamp-2 mt-3 pt-3 border-t">
                        {audit.observations}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="p-8 md:p-12 text-center">
                <Calendar className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">Aucun audit</h3>
                <p className="text-sm md:text-base text-muted-foreground">
                  Vous n'avez pas d'audits {filter !== "tous" && filter} pour le moment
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
