import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar, MapPin, Clock, CheckCircle2, AlertCircle } from "lucide-react";
import type { Audit } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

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
    planifies: audits?.filter(a => a.statutAudit === "planifie").length || 0,
    enCours: audits?.filter(a => a.statutAudit === "en_cours").length || 0,
    realises: audits?.filter(a => a.statutAudit === "realise").length || 0,
  };

  const getStatusBadge = (statut: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      planifie: { label: "Planifié", className: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
      en_cours: { label: "En cours", className: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200" },
      realise: { label: "Réalisé", className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" },
      valide: { label: "Validé", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200" },
    };
    const variant = variants[statut] || variants.planifie;
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  const isPast = (date: Date) => {
    return new Date(date) < new Date();
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-6 max-w-6xl">
        {/* Header */}
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold mb-2">
              Bonjour, {user?.firstName || "Auditeur"}
            </h1>
            <p className="text-muted-foreground">
              Gérez vos audits assignés et suivez votre activité
            </p>
          </div>
          <Link href="/bootstrap-admin">
            <Button variant="outline" size="sm" data-testid="link-bootstrap-admin">
              Devenir Admin
            </Button>
          </Link>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card className="hover-elevate cursor-pointer" onClick={() => setFilter("planifie")}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                À réaliser
              </CardTitle>
              <Calendar className="w-5 h-5 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.planifies}</div>
            </CardContent>
          </Card>

          <Card className="hover-elevate cursor-pointer" onClick={() => setFilter("en_cours")}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                En cours
              </CardTitle>
              <Clock className="w-5 h-5 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.enCours}</div>
            </CardContent>
          </Card>

          <Card className="hover-elevate cursor-pointer" onClick={() => setFilter("realise")}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Réalisés
              </CardTitle>
              <CheckCircle2 className="w-5 h-5 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.realises}</div>
            </CardContent>
          </Card>
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
          {[
            { value: "tous", label: "Tous" },
            { value: "planifie", label: "Planifiés" },
            { value: "en_cours", label: "En cours" },
            { value: "realise", label: "Réalisés" },
          ].map((tab) => (
            <Button
              key={tab.value}
              variant={filter === tab.value ? "default" : "outline"}
              size="sm"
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
              <Skeleton key={i} className="h-32 w-full" />
            ))
          ) : filteredAudits && filteredAudits.length > 0 ? (
            filteredAudits.map((audit) => (
              <Card key={audit.id} className="hover-elevate" data-testid={`card-audit-${audit.id}`}>
                <CardContent className="p-4 md:p-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex-1 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            {getStatusBadge(audit.statutAudit)}
                            {isPast(audit.dateAudit) && audit.statutAudit === "planifie" && (
                              <Badge className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
                                <AlertCircle className="w-3 h-3 mr-1" />
                                En retard
                              </Badge>
                            )}
                          </div>
                          <h3 className="font-semibold">
                            Site: {audit.idSiteAudit.substring(0, 12)}...
                          </h3>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          <span className="font-mono">
                            {format(new Date(audit.dateAudit), "dd/MM/yyyy HH:mm", { locale: fr })}
                          </span>
                        </div>
                        {audit.latitude && audit.longitude && (
                          <div className="flex items-center gap-1">
                            <MapPin className="w-4 h-4" />
                            <span className="font-mono text-xs">
                              {audit.latitude}, {audit.longitude}
                            </span>
                          </div>
                        )}
                      </div>

                      {audit.observations && (
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {audit.observations}
                        </p>
                      )}
                    </div>

                    <div className="flex gap-2">
                      {audit.statutAudit === "planifie" && (
                        <Link href={`/auditeur/audit/${audit.id}`}>
                          <Button data-testid={`button-start-audit-${audit.id}`}>
                            Commencer l'audit
                          </Button>
                        </Link>
                      )}
                      {audit.statutAudit === "en_cours" && (
                        <Link href={`/auditeur/audit/${audit.id}`}>
                          <Button variant="outline" data-testid={`button-continue-audit-${audit.id}`}>
                            Continuer
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="p-12 text-center">
                <Calendar className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">Aucun audit</h3>
                <p className="text-muted-foreground">
                  Vous n'avez pas d'audits {filter !== "tous" && `"${filter}"`} pour le moment
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
