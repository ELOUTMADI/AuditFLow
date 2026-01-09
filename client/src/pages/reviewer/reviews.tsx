import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { 
  Clock, 
  Search, 
  CheckCircle2, 
  AlertCircle, 
  Timer,
  FileText,
  User,
  Building2,
  MessageSquare,
  LogOut,
  CalendarClock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Skeleton } from "@/components/ui/skeleton";
import { format, differenceInDays, differenceInHours, isPast } from "date-fns";
import { Progress } from "@/components/ui/progress";
import { fr } from "date-fns/locale";
import { useAuth } from "@/hooks/useAuth";
import type { Review, Audit, Auditeur, Operateur } from "@shared/schema";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type ReviewWithDetails = Review & {
  audit?: Audit;
  auditeur?: Auditeur;
  operateur?: Operateur;
};

type AuditWithDetails = Audit & {
  nomSite?: string;
  nomTypeAudit?: string;
  operateur?: Operateur;
};

type UnifiedRow = {
  id: string;
  phase: "pending_audit" | "review";
  auditCode: string | null;
  operateurName: string | null;
  siteName: string | null;
  auditeurName: string | null;
  typeObservation: string | null;
  dateExecution: Date | string | null;
  dateLimiteRapport: Date | string | null;
  dateDeclaration: Date | string | null;
  statutRapport: string | null;
  dateLimiteReview: Date | string | null;
  statutReview: string | null;
  commentaireReviewer: string | null;
  rapportDeclare: string | null;
  review?: ReviewWithDetails;
  audit?: AuditWithDetails;
};

const getStatusBadge = (status: string | null | undefined) => {
  const statusConfig = {
    en_cours: { 
      label: "En cours", 
      className: "bg-blue-500/10 text-blue-600 hover:bg-blue-500/20" 
    },
    en_attente: { 
      label: "En attente", 
      className: "bg-gray-500/10 text-gray-600 hover:bg-gray-500/20" 
    },
    a_temps: { 
      label: "À temps", 
      className: "bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20" 
    },
    hors_delai: { 
      label: "Hors délai", 
      className: "bg-red-500/10 text-red-600 hover:bg-red-500/20" 
    },
  };

  const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.en_attente;
  return <Badge className={config.className}>{config.label}</Badge>;
};

const getRemainingDays = (limitDate: Date | string | null | undefined) => {
  if (!limitDate) return null;
  const limit = new Date(limitDate);
  const today = new Date();
  const days = differenceInDays(limit, today);
  
  if (isPast(limit)) {
    return { value: Math.abs(days), isLate: true };
  }
  return { value: days, isLate: false };
};

const getTypeObservationBadge = (type: string | null | undefined) => {
  const typeConfig: Record<string, { label: string; className: string }> = {
    AucunNC: { label: "Aucun NC", className: "bg-green-500/10 text-green-600" },
    InobservationNCMineure: { label: "Inobservation / NC mineure", className: "bg-orange-500/10 text-orange-600" },
    IrregulariteInfraction: { label: "Irrégularité / Infraction", className: "bg-red-500/10 text-red-600" },
  };
  
  if (!type) return <span className="text-muted-foreground">-</span>;
  const config = typeConfig[type] || { label: type, className: "bg-gray-500/10 text-gray-600" };
  return <Badge className={config.className}>{config.label}</Badge>;
};

const getReportStatusBadge = (review: { rapportDeclare: string | null; statutDelaiAuditeur: string | null }) => {
  const statusConfig = {
    en_cours: { 
      label: "En cours", 
      className: "bg-blue-500/10 text-blue-600 hover:bg-blue-500/20" 
    },
    a_temps: { 
      label: "À temps", 
      className: "bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20" 
    },
    hors_delai: { 
      label: "Hors délai", 
      className: "bg-red-500/10 text-red-600 hover:bg-red-500/20" 
    },
    non_soumis: { 
      label: "Non soumis", 
      className: "bg-orange-500/10 text-orange-600 hover:bg-orange-500/20" 
    },
  };

  if (review.rapportDeclare === "non") {
    const config = statusConfig.non_soumis;
    return <Badge className={config.className}>{config.label}</Badge>;
  }
  if (review.rapportDeclare === "oui") {
    const config = statusConfig[review.statutDelaiAuditeur as keyof typeof statusConfig] || statusConfig.en_cours;
    return <Badge className={config.className}>{config.label}</Badge>;
  }
  const config = statusConfig[review.statutDelaiAuditeur as keyof typeof statusConfig] || statusConfig.en_cours;
  return <Badge className={config.className}>{config.label}</Badge>;
};

export default function ReviewerReviewsPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedReviewId, setSelectedReviewId] = useState<string | null>(null);
  const [isReviewDialogOpen, setIsReviewDialogOpen] = useState(false);
  const [reviewComment, setReviewComment] = useState("");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const { toast } = useToast();
  const { user } = useAuth();

  const { data: reviews, isLoading } = useQuery<ReviewWithDetails[]>({
    queryKey: ["/api/reviewer/me/reviews"],
  });

  const { data: assignedAudits, isLoading: isLoadingAudits } = useQuery<AuditWithDetails[]>({
    queryKey: ["/api/reviewer/me/audits"],
  });

  // Filter audits that don't have a review yet (pending execution)
  const pendingAudits = assignedAudits?.filter(audit => {
    const hasReview = reviews?.some(r => r.idAudit === audit.id);
    return !hasReview;
  }) || [];

  // Create unified rows combining pending audits and reviews
  const unifiedRows: UnifiedRow[] = (() => {
    const rows: UnifiedRow[] = [];
    
    // Add pending audits
    pendingAudits.forEach(audit => {
      rows.push({
        id: `pending-${audit.id}`,
        phase: "pending_audit",
        auditCode: audit.code,
        operateurName: audit.operateur?.nomOperateur || null,
        siteName: audit.nomSite || null,
        auditeurName: null,
        typeObservation: null,
        dateExecution: null,
        dateLimiteRapport: null,
        dateDeclaration: null,
        statutRapport: null,
        dateLimiteReview: null,
        statutReview: null,
        commentaireReviewer: null,
        rapportDeclare: null,
        audit: audit,
      });
    });
    
    // Add reviews
    reviews?.forEach(review => {
      rows.push({
        id: review.id,
        phase: "review",
        auditCode: review.audit?.code || null,
        operateurName: review.operateur?.nomOperateur || null,
        siteName: null,
        auditeurName: review.auditeur ? `${review.auditeur.prenom} ${review.auditeur.nom}` : null,
        typeObservation: review.typeObservation,
        dateExecution: review.dateFinAudit,
        dateLimiteRapport: review.dateLimiteDeclarationRapport,
        dateDeclaration: review.dateDeclarationRapport,
        statutRapport: review.statutDelaiAuditeur,
        dateLimiteReview: review.dateLimiteReview,
        statutReview: review.statutDelaiReviewer,
        commentaireReviewer: review.commentaireReviewer,
        rapportDeclare: review.rapportDeclare,
        review: review,
      });
    });
    
    return rows;
  })();

  const submitReviewMutation = useMutation({
    mutationFn: async ({ id, comment }: { id: string; comment: string }) => {
      return await apiRequest("PATCH", `/api/reviewer/me/reviews/${id}/submit`, {
        commentaireReviewer: comment,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reviewer/me/reviews"] });
      setIsReviewDialogOpen(false);
      setReviewComment("");
      toast({
        title: "Review soumise",
        description: "La review a été enregistrée avec succès.",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de soumettre la review.",
        variant: "destructive",
      });
    },
  });

  // Get available years from reviews and audits
  const availableYears = Array.from(
    new Set([
      ...(reviews?.map(r => r.dateFinAudit ? new Date(r.dateFinAudit).getFullYear() : null).filter(Boolean) || []),
      ...(assignedAudits?.map(a => new Date(a.dateAudit).getFullYear()) || [])
    ] as number[])
  ).sort((a, b) => b - a);

  const filteredRows = unifiedRows.filter((row) => {
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch = !searchTerm || 
      (row.auditCode ?? "").toLowerCase().includes(searchLower) ||
      (row.auditeurName ?? "").toLowerCase().includes(searchLower) ||
      (row.operateurName ?? "").toLowerCase().includes(searchLower) ||
      (row.siteName ?? "").toLowerCase().includes(searchLower);
    
    // Year filter
    let matchesYear = yearFilter === "all";
    if (!matchesYear) {
      if (row.phase === "review" && row.dateExecution) {
        matchesYear = new Date(row.dateExecution).getFullYear().toString() === yearFilter;
      } else if (row.phase === "pending_audit" && row.audit?.dateAudit) {
        matchesYear = new Date(row.audit.dateAudit).getFullYear().toString() === yearFilter;
      }
    }
    
    return matchesSearch && matchesYear;
  });

  const handleOpenReviewDialog = (reviewId: string) => {
    setSelectedReviewId(reviewId);
    const review = reviews?.find(r => r.id === reviewId);
    setReviewComment(review?.commentaireReviewer || "");
    setIsReviewDialogOpen(true);
  };

  const handleSubmitReview = () => {
    if (selectedReviewId && reviewComment.trim()) {
      submitReviewMutation.mutate({
        id: selectedReviewId,
        comment: reviewComment,
      });
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } finally {
      queryClient.removeQueries();
      queryClient.clear();
      window.location.href = "/login";
    }
  };

  const pendingReviews = reviews?.filter(r => r.statutDelaiReviewer === "en_cours") || [];
  const completedReviews = reviews?.filter(r => r.statutDelaiReviewer === "a_temps" || r.statutDelaiReviewer === "hors_delai") || [];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary rounded-md flex items-center justify-center">
              <Clock className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-semibold">Suivi Délais</h1>
              <p className="text-xs text-muted-foreground">
                {user?.firstName} {user?.lastName}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={handleLogout} data-testid="button-logout">
            <LogOut className="w-4 h-4 mr-2" />
            Déconnexion
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6">
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Audits assignés</CardTitle>
              <CalendarClock className="h-4 w-4 text-purple-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-600">{pendingAudits.length}</div>
              <p className="text-xs text-muted-foreground">En attente d'exécution</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Reviews assignées</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{reviews?.length || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">En attente</CardTitle>
              <Timer className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{pendingReviews.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Complétées</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-600">{completedReviews.length}</div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <CardTitle>Suivi des audits et reviews</CardTitle>
              <div className="flex items-center gap-2">
                <Select value={yearFilter} onValueChange={setYearFilter}>
                  <SelectTrigger className="w-28" data-testid="filter-year">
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
                <div className="relative w-full md:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Rechercher..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                    data-testid="input-search-reviews"
                  />
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading || isLoadingAudits ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Phase</TableHead>
                    <TableHead>Audit</TableHead>
                    <TableHead>Opérateur</TableHead>
                    <TableHead>Auditeur</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Fin audit</TableHead>
                    <TableHead>Délai rapport</TableHead>
                    <TableHead>Statut rapport</TableHead>
                    <TableHead>Délai review</TableHead>
                    <TableHead>Statut review</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={11} className="text-center py-8 text-muted-foreground">
                        Aucune entrée trouvée
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredRows.map((row) => {
                      const auditeurRemaining = getRemainingDays(row.dateLimiteRapport);
                      const reviewerRemaining = getRemainingDays(row.dateLimiteReview);
                      const isPending = row.phase === "pending_audit";
                      
                      return (
                        <TableRow 
                          key={row.id} 
                          data-testid={`row-${row.phase}-${row.id}`}
                          className={isPending ? "bg-purple-50/50 dark:bg-purple-950/20" : ""}
                        >
                          <TableCell>
                            {isPending ? (
                              <Badge className="bg-purple-500/10 text-purple-600">
                                <CalendarClock className="w-3 h-3 mr-1" />
                                En attente
                              </Badge>
                            ) : (
                              <Badge className="bg-blue-500/10 text-blue-600">
                                <FileText className="w-3 h-3 mr-1" />
                                Review
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <span className="font-mono text-sm">{row.auditCode || "-"}</span>
                          </TableCell>
                          <TableCell>
                            <span className="truncate max-w-[150px]">
                              {row.operateurName || "-"}
                            </span>
                          </TableCell>
                          <TableCell>
                            <span className="text-sm">
                              {row.auditeurName || (isPending ? row.siteName || "-" : "-")}
                            </span>
                          </TableCell>
                          <TableCell>
                            {isPending ? (
                              <span className="text-muted-foreground">-</span>
                            ) : (
                              getTypeObservationBadge(row.typeObservation)
                            )}
                          </TableCell>
                          <TableCell>
                            <span className="text-sm text-muted-foreground">
                              {row.dateExecution 
                                ? format(new Date(row.dateExecution), "dd/MM/yyyy", { locale: fr })
                                : "-"
                              }
                            </span>
                          </TableCell>
                          <TableCell>
                            {isPending ? (
                              <span className="text-muted-foreground">-</span>
                            ) : row.review?.statutDelaiAuditeur === "en_cours" && auditeurRemaining ? (
                              <span className={`text-sm font-medium ${auditeurRemaining.isLate ? "text-red-600" : "text-blue-600"}`}>
                                {auditeurRemaining.isLate 
                                  ? `-${auditeurRemaining.value}j` 
                                  : `${auditeurRemaining.value}j restants`
                                }
                              </span>
                            ) : (
                              <span className="text-sm text-muted-foreground">
                                {row.review?.delaiAuditeurJours ? `${row.review.delaiAuditeurJours}j` : "-"}
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            {isPending ? (
                              <span className="text-muted-foreground">-</span>
                            ) : row.review ? (
                              getReportStatusBadge(row.review)
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {isPending ? (
                              <span className="text-muted-foreground">-</span>
                            ) : row.review?.statutDelaiReviewer === "en_cours" && reviewerRemaining ? (
                              <span className={`text-sm font-medium ${reviewerRemaining.isLate ? "text-red-600" : "text-blue-600"}`}>
                                {reviewerRemaining.isLate 
                                  ? `-${reviewerRemaining.value}j` 
                                  : `${reviewerRemaining.value}j restants`
                                }
                              </span>
                            ) : (
                              <span className="text-sm text-muted-foreground">
                                {row.review?.delaiReviewerJours ? `${row.review.delaiReviewerJours}j` : "-"}
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            {isPending ? (
                              <span className="text-muted-foreground">-</span>
                            ) : (
                              getStatusBadge(row.statutReview)
                            )}
                          </TableCell>
                          <TableCell>
                            {!isPending && row.review && (
                              <>
                                {(row.statutReview === "en_cours" || row.statutReview === "en_attente") && !row.commentaireReviewer ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleOpenReviewDialog(row.review!.id)}
                                    data-testid={`button-submit-review-${row.id}`}
                                  >
                                    <MessageSquare className="w-4 h-4 mr-1" />
                                    Reviewer
                                  </Button>
                                ) : row.commentaireReviewer ? (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleOpenReviewDialog(row.review!.id)}
                                    data-testid={`button-view-review-${row.id}`}
                                  >
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                  </Button>
                                ) : null}
                              </>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </main>

      <Dialog open={isReviewDialogOpen} onOpenChange={setIsReviewDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {reviews?.find(r => r.id === selectedReviewId)?.commentaireReviewer 
                ? "Voir la review" 
                : "Soumettre une review"
              }
            </DialogTitle>
            <DialogDescription>
              {reviews?.find(r => r.id === selectedReviewId)?.commentaireReviewer 
                ? "Détails de la review soumise."
                : "Entrez votre commentaire de review pour cet audit."
              }
            </DialogDescription>
          </DialogHeader>
          
          {(() => {
            const selectedReview = reviews?.find(r => r.id === selectedReviewId);
            if (!selectedReview) return null;
            
            const now = new Date();
            const startDate = selectedReview.dateDeclarationRapport 
              ? new Date(selectedReview.dateDeclarationRapport) 
              : null;
            const deadline = selectedReview.dateLimiteReview 
              ? new Date(selectedReview.dateLimiteReview) 
              : null;
            const totalDays = selectedReview.delaiReviewerJours || 30;
            
            const hasValidDates = startDate && deadline && !isNaN(startDate.getTime()) && !isNaN(deadline.getTime());
            const daysRemaining = hasValidDates ? differenceInDays(deadline, now) : 0;
            const hoursRemaining = hasValidDates ? Math.abs(differenceInHours(deadline, now) % 24) : 0;
            const daysPassed = hasValidDates ? differenceInDays(now, startDate) : 0;
            const progressPercent = totalDays > 0 ? Math.min(100, Math.max(0, (daysPassed / totalDays) * 100)) : 100;
            const isOverdue = hasValidDates && now > deadline;
            const isUrgent = daysRemaining <= 2 && daysRemaining >= 0 && !isOverdue;
            const isAlreadyReviewed = !!selectedReview.commentaireReviewer;

            return (
              <div className="space-y-4 py-4">
                <div className="grid grid-cols-2 gap-3 p-3 bg-muted/50 rounded-lg">
                  <div>
                    <p className="text-xs text-muted-foreground">Audit</p>
                    <p className="font-mono text-sm font-medium">{selectedReview.audit?.code || "-"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Opérateur</p>
                    <p className="text-sm font-medium truncate">{selectedReview.operateur?.nomOperateur || "-"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Auditeur</p>
                    <p className="text-sm font-medium">
                      {selectedReview.auditeur ? `${selectedReview.auditeur.prenom} ${selectedReview.auditeur.nom}` : "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Type observation</p>
                    <div className="mt-0.5">{getTypeObservationBadge(selectedReview.typeObservation)}</div>
                  </div>
                </div>

                {!isAlreadyReviewed && hasValidDates && (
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
                          {isOverdue ? "Délai dépassé" : "Temps restant pour la review"}
                        </span>
                      </div>
                      <span className={`text-2xl font-bold ${
                        isOverdue ? "text-red-600" : isUrgent ? "text-amber-600" : "text-blue-600"
                      }`}>
                        {isOverdue 
                          ? `+${Math.abs(daysRemaining)}j` 
                          : `${daysRemaining}j ${hoursRemaining}h`
                        }
                      </span>
                    </div>
                    <Progress 
                      value={progressPercent} 
                      className={`h-2 ${
                        isOverdue 
                          ? "[&>div]:bg-red-500" 
                          : isUrgent 
                            ? "[&>div]:bg-amber-500" 
                            : "[&>div]:bg-blue-500"
                      }`}
                    />
                    <p className="text-xs text-muted-foreground mt-2">
                      Date limite : {format(deadline, "d MMMM yyyy", { locale: fr })}
                    </p>
                  </div>
                )}

                {isAlreadyReviewed && (
                  <div className="p-4 bg-emerald-50 dark:bg-emerald-950 rounded-lg border border-emerald-200 dark:border-emerald-800">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                      <div>
                        <p className="font-medium text-emerald-800 dark:text-emerald-200">
                          Review effectuée
                        </p>
                        <p className="text-sm text-emerald-600 dark:text-emerald-400">
                          {selectedReview.statutDelaiReviewer === "a_temps" ? "Soumise dans les délais" : "Soumise hors délai"}
                          {selectedReview.dateRealisationReview && (
                            <> le {format(new Date(selectedReview.dateRealisationReview), "d MMMM yyyy", { locale: fr })}</>
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Commentaire de review {!isAlreadyReviewed && <span className="text-red-500">*</span>}
                  </label>
                  <Textarea
                    placeholder="Votre commentaire de review..."
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    className="min-h-[120px]"
                    disabled={isAlreadyReviewed}
                    data-testid="textarea-review-comment"
                  />
                </div>
              </div>
            );
          })()}
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsReviewDialogOpen(false);
                setReviewComment("");
              }}
              data-testid="button-cancel-review"
            >
              {reviews?.find(r => r.id === selectedReviewId)?.commentaireReviewer ? "Fermer" : "Annuler"}
            </Button>
            {!reviews?.find(r => r.id === selectedReviewId)?.commentaireReviewer && (
              <Button
                onClick={handleSubmitReview}
                disabled={!reviewComment.trim() || submitReviewMutation.isPending}
                data-testid="button-confirm-review"
              >
                {submitReviewMutation.isPending ? "Envoi..." : "Soumettre la review"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
