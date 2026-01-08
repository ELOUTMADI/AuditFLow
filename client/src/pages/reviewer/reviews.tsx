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

  const filteredReviews = reviews?.filter((review) => {
    const searchLower = searchTerm.toLowerCase();
    return !searchTerm || 
      (review.audit?.code ?? "").toLowerCase().includes(searchLower) ||
      (review.auditeur?.nom ?? "").toLowerCase().includes(searchLower) ||
      (review.auditeur?.prenom ?? "").toLowerCase().includes(searchLower) ||
      (review.operateur?.nomOperateur ?? "").toLowerCase().includes(searchLower);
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

        {/* Section Audits en attente d'exécution */}
        {pendingAudits.length > 0 && (
          <Card className="border-purple-200 dark:border-purple-800">
            <CardHeader>
              <div className="flex items-center gap-2">
                <CalendarClock className="h-5 w-5 text-purple-600" />
                <CardTitle>Audits en attente d'exécution</CardTitle>
              </div>
              <p className="text-sm text-muted-foreground">
                Ces audits vous sont assignés mais n'ont pas encore été terminés par les auditeurs.
              </p>
            </CardHeader>
            <CardContent>
              {isLoadingAudits ? (
                <div className="space-y-4">
                  {[...Array(2)].map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Code</TableHead>
                      <TableHead>Opérateur</TableHead>
                      <TableHead>Site</TableHead>
                      <TableHead>Date prévue</TableHead>
                      <TableHead>Type inspection</TableHead>
                      <TableHead>Statut</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingAudits.map((audit) => (
                      <TableRow key={audit.id} data-testid={`row-pending-audit-${audit.id}`}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-purple-600" />
                            <span className="font-mono text-sm">{audit.code}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-muted-foreground" />
                            <span className="truncate max-w-[150px]">
                              {audit.operateur?.nomOperateur || "-"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm">{audit.nomSite || "-"}</span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">
                            {audit.dateAudit 
                              ? format(new Date(audit.dateAudit), "dd/MM/yyyy", { locale: fr })
                              : "-"
                            }
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge className="bg-gray-500/10 text-gray-600">
                            {audit.statutAudit || "-"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge className="bg-purple-500/10 text-purple-600">
                            En attente
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <CardTitle>Mes reviews</CardTitle>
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
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Audit</TableHead>
                    <TableHead>Opérateur</TableHead>
                    <TableHead>Auditeur</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Fin audit</TableHead>
                    <TableHead>Délai rapport</TableHead>
                    <TableHead>Date décl.</TableHead>
                    <TableHead>Statut rapport</TableHead>
                    <TableHead>Délai review</TableHead>
                    <TableHead>Statut review</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredReviews?.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={11} className="text-center py-8 text-muted-foreground">
                        Aucune review assignée
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredReviews?.map((review) => {
                      const auditeurRemaining = getRemainingDays(review.dateLimiteDeclarationRapport);
                      const reviewerRemaining = getRemainingDays(review.dateLimiteReview);
                      
                      return (
                        <TableRow key={review.id} data-testid={`row-review-${review.id}`}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <FileText className="w-4 h-4 text-muted-foreground" />
                              <span className="font-mono text-sm">{review.audit?.code || "-"}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Building2 className="w-4 h-4 text-muted-foreground" />
                              <span className="truncate max-w-[150px]">
                                {review.operateur?.nomOperateur || "-"}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <span className="text-sm">
                              {review.auditeur ? `${review.auditeur.prenom} ${review.auditeur.nom}` : "-"}
                            </span>
                          </TableCell>
                          <TableCell>
                            {getTypeObservationBadge(review.typeObservation)}
                          </TableCell>
                          <TableCell>
                            <span className="text-sm text-muted-foreground">
                              {review.dateFinAudit 
                                ? format(new Date(review.dateFinAudit), "dd/MM/yyyy", { locale: fr })
                                : "-"
                              }
                            </span>
                          </TableCell>
                          <TableCell>
                            {review.statutDelaiAuditeur === "en_cours" && auditeurRemaining ? (
                              <span className={`text-sm font-medium ${auditeurRemaining.isLate ? "text-red-600" : "text-blue-600"}`}>
                                {auditeurRemaining.isLate 
                                  ? `-${auditeurRemaining.value}j` 
                                  : `${auditeurRemaining.value}j restants`
                                }
                              </span>
                            ) : (
                              <span className="text-sm text-muted-foreground">
                                {review.delaiAuditeurJours}j
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            <span className="text-sm text-muted-foreground">
                              {review.dateDeclarationRapport 
                                ? format(new Date(review.dateDeclarationRapport), "dd/MM/yyyy", { locale: fr })
                                : "-"
                              }
                            </span>
                          </TableCell>
                          <TableCell>
                            {getReportStatusBadge(review)}
                          </TableCell>
                          <TableCell>
                            {review.statutDelaiReviewer === "en_cours" && reviewerRemaining ? (
                              <span className={`text-sm font-medium ${reviewerRemaining.isLate ? "text-red-600" : "text-blue-600"}`}>
                                {reviewerRemaining.isLate 
                                  ? `-${reviewerRemaining.value}j` 
                                  : `${reviewerRemaining.value}j restants`
                                }
                              </span>
                            ) : (
                              <span className="text-sm text-muted-foreground">
                                {review.delaiReviewerJours ? `${review.delaiReviewerJours}j` : "-"}
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            {getStatusBadge(review.statutDelaiReviewer)}
                          </TableCell>
                          <TableCell>
                            {(review.statutDelaiReviewer === "en_cours" || review.statutDelaiReviewer === "en_attente") && !review.commentaireReviewer ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleOpenReviewDialog(review.id)}
                                data-testid={`button-submit-review-${review.id}`}
                              >
                                <MessageSquare className="w-4 h-4 mr-1" />
                                Reviewer
                              </Button>
                            ) : review.commentaireReviewer ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleOpenReviewDialog(review.id)}
                                data-testid={`button-view-review-${review.id}`}
                              >
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              </Button>
                            ) : null}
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
