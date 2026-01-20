import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { 
  Clock, 
  Search, 
  Filter, 
  CheckCircle2, 
  AlertCircle, 
  Timer,
  FileText,
  User,
  Building2,
  Calendar,
  CalendarClock,
  MessageSquare,
  BarChart3,
  ArrowUpDown,
  Download,
  UserCheck,
  TrendingUp,
  Upload,
  File,
  ExternalLink,
  X,
  Eye,
  MapPin,
  Beaker,
  AlertTriangle,
  Image,
  FlaskConical,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Skeleton } from "@/components/ui/skeleton";
import { format, differenceInDays, differenceInHours, isPast, startOfMonth, getMonth, getYear } from "date-fns";
import { formatDateInspection, calculateAuditDeadline } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import { fr } from "date-fns/locale";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PDFUploader } from "@/components/PDFUploader";
import type { Review, Audit, Auditeur, Operateur, TypeAudit, SiteAudit, PhotoAudit, ProgrammeCertification } from "@shared/schema";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

type ReviewWithDetails = Review & {
  audit?: Audit;
  auditeur?: Auditeur;
  reviewer?: Auditeur;
  operateur?: Operateur;
};

type DetailedReview = Review & {
  audit?: Audit & {
    typeAudit?: TypeAudit;
    siteAudit?: SiteAudit;
    photos?: PhotoAudit[];
  };
  auditeur?: Auditeur;
  operateur?: Operateur;
  programmeCertification?: ProgrammeCertification;
  reviewer?: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
  };
};

type ReviewStats = {
  total: number;
  rapportsEnCours: number;
  rapportsATemps: number;
  rapportsHorsDelai: number;
  reviewsEnAttente: number;
  reviewsEnCours: number;
  reviewsATemps: number;
  reviewsHorsDelai: number;
  tauxRapportsHorsDelai: number;
  tauxReviewsHorsDelai: number;
};

const getStatusBadge = (status: string | null | undefined, type: "auditeur" | "reviewer") => {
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
    non_soumis: { 
      label: "Non soumis", 
      className: "bg-orange-500/10 text-orange-600 hover:bg-orange-500/20" 
    },
  };

  const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.en_attente;
  return <Badge className={config.className}>{config.label}</Badge>;
};

const getReportStatusBadge = (review: { rapportDeclare: string | null; statutDelaiAuditeur: string | null }) => {
  if (review.rapportDeclare === "non") {
    return getStatusBadge("non_soumis", "auditeur");
  }
  if (review.rapportDeclare === "oui") {
    return getStatusBadge(review.statutDelaiAuditeur, "auditeur");
  }
  return getStatusBadge(review.statutDelaiAuditeur, "auditeur");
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

type ReviewerUser = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: string;
  statut: string;
};

type AuditWithDetails = Audit & {
  nomSite?: string;
  nomTypeAudit?: string;
  operateur?: Operateur;
  auditeurs?: Auditeur[];
};

type UnifiedRow = {
  id: string;
  phase: "pending_audit" | "review";
  auditCode: string | null;
  operateurName: string | null;
  operateurId: string | null;
  auditeurName: string | null;
  auditeurId: string | null;
  typeObservation: string | null;
  dateInspection: Date | string | null;
  dateLimiteAudit: Date | string | null;
  statutDelaiAudit: string | null;
  dateExecution: Date | string | null;
  dateLimiteRapport: Date | string | null;
  dateDeclaration: Date | string | null;
  statutRapport: string | null;
  dateLimiteReview: Date | string | null;
  statutReview: string | null;
  reviewerName: string | null;
  reviewerUserId: string | null;
  reviewerUserIds: string[] | null;
  commentaireReviewer: string | null;
  rapportDeclare: string | null;
  review?: ReviewWithDetails;
  audit?: AuditWithDetails;
};

export default function ReviewsPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterAuditeur, setFilterAuditeur] = useState<string>("all");
  const [filterOperateur, setFilterOperateur] = useState<string>("all");
  const [filterReviewer, setFilterReviewer] = useState<string>("all");
  const [filterStatut, setFilterStatut] = useState<string>("all");
  const [selectedReviewId, setSelectedReviewId] = useState<string | null>(null);
  const [selectedAuditId, setSelectedAuditId] = useState<string | null>(null);
  const [isReviewDialogOpen, setIsReviewDialogOpen] = useState(false);
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  const [isDetailsDialogOpen, setIsDetailsDialogOpen] = useState(false);
  const [selectedDetailsReviewId, setSelectedDetailsReviewId] = useState<string | null>(null);
  const [selectedReviewerUserId, setSelectedReviewerUserId] = useState<string>("");
  const [reviewComment, setReviewComment] = useState("");
  const [pdfPath, setPdfPath] = useState<string | null>(null);
  const [pdfName, setPdfName] = useState<string | null>(null);
  const [decisionPath, setDecisionPath] = useState<string | null>(null);
  const [decisionName, setDecisionName] = useState<string | null>(null);
  const { toast } = useToast();

  // Fetch detailed review when dialog is open
  const { data: detailedReview, isLoading: isLoadingDetails } = useQuery<DetailedReview>({
    queryKey: ["/api/reviews", selectedDetailsReviewId, "details"],
    queryFn: async () => {
      const response = await fetch(`/api/reviews/${selectedDetailsReviewId}/details`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Erreur lors du chargement");
      return response.json();
    },
    enabled: !!selectedDetailsReviewId && isDetailsDialogOpen,
  });

  const { data: reviews, isLoading } = useQuery<ReviewWithDetails[]>({
    queryKey: ["/api/reviews"],
  });

  const { data: stats } = useQuery<ReviewStats>({
    queryKey: ["/api/reviews/stats"],
  });

  const { data: auditeurs } = useQuery<Auditeur[]>({
    queryKey: ["/api/auditeurs"],
  });

  const { data: operateurs } = useQuery<Operateur[]>({
    queryKey: ["/api/operateurs"],
  });

  const { data: reviewerUsers } = useQuery<ReviewerUser[]>({
    queryKey: ["/api/reviewers"],
  });

  const { data: audits } = useQuery<AuditWithDetails[]>({
    queryKey: ["/api/audits"],
  });

  const unifiedRows: UnifiedRow[] = (() => {
    const rows: UnifiedRow[] = [];
    
    // Ajouter les audits en attente d'exécution (pas encore exécutés, avec ou sans reviewer)
    audits?.forEach(audit => {
      const hasReview = reviews?.some(r => r.idAudit === audit.id);
      const isNotExecuted = !audit.dateExecution;
      
      if (!hasReview && isNotExecuted) {
        const hasReviewerAssigned = audit.reviewerUserIds && audit.reviewerUserIds.length > 0;
        const assignedReviewers = reviewerUsers?.filter(r => 
          audit.reviewerUserIds?.includes(r.id)
        ) || [];
        const reviewerNames = assignedReviewers.map(r => `${r.firstName} ${r.lastName}`).join(", ");
        const primaryAuditeur = audit.auditeurs?.[0];
        
        // Calculer les délais pour l'audit en attente
        const deadlineInfo = calculateAuditDeadline(audit.dateAudit, null, null);
        
        rows.push({
          id: `pending-${audit.id}`,
          phase: "pending_audit",
          auditCode: audit.code,
          operateurName: audit.operateur?.nomOperateur || null,
          operateurId: audit.operateur?.id || null,
          auditeurName: primaryAuditeur ? `${primaryAuditeur.prenom} ${primaryAuditeur.nom}` : null,
          auditeurId: primaryAuditeur?.id || null,
          typeObservation: null,
          dateInspection: audit.dateAudit,
          dateLimiteAudit: deadlineInfo.deadline,
          statutDelaiAudit: deadlineInfo.status,
          dateExecution: null,
          dateLimiteRapport: null,
          dateDeclaration: null,
          statutRapport: null,
          dateLimiteReview: null,
          statutReview: null,
          reviewerName: reviewerNames || null,
          reviewerUserId: null,
          reviewerUserIds: audit.reviewerUserIds || null,
          commentaireReviewer: null,
          rapportDeclare: null,
          audit: audit,
        });
      }
    });
    
    // Ajouter les reviews existantes
    reviews?.forEach(review => {
      // Calculer les délais pour l'audit exécuté
      const deadlineInfo = review.audit?.dateAudit 
        ? calculateAuditDeadline(review.audit.dateAudit, review.dateFinAudit, review.rapportDeclare)
        : null;
      
      rows.push({
        id: review.id,
        phase: "review",
        auditCode: review.audit?.code || null,
        operateurName: review.operateur?.nomOperateur || null,
        operateurId: review.operateur?.id || null,
        auditeurName: review.auditeur ? `${review.auditeur.prenom} ${review.auditeur.nom}` : null,
        auditeurId: review.idAuditeur,
        typeObservation: review.typeObservation,
        dateInspection: review.audit?.dateAudit || null,
        dateLimiteAudit: deadlineInfo?.deadline || null,
        statutDelaiAudit: deadlineInfo?.status || null,
        dateExecution: review.dateFinAudit,
        dateLimiteRapport: review.dateLimiteDeclarationRapport,
        dateDeclaration: review.dateDeclarationRapport,
        statutRapport: review.statutDelaiAuditeur,
        dateLimiteReview: review.dateLimiteReview,
        statutReview: review.statutDelaiReviewer,
        reviewerName: review.reviewerName || (review.reviewer ? `${review.reviewer.prenom} ${review.reviewer.nom}` : null),
        reviewerUserId: review.reviewerUserId,
        reviewerUserIds: null,
        commentaireReviewer: review.commentaireReviewer,
        rapportDeclare: review.rapportDeclare,
        review: review,
      });
    });
    
    return rows;
  })();

  const uniqueReviewers = reviews?.reduce((acc, r) => {
    if (r.reviewerName && !acc.find(x => x.name === r.reviewerName)) {
      acc.push({ id: r.reviewerUserId || r.reviewerName, name: r.reviewerName });
    }
    return acc;
  }, [] as { id: string; name: string }[]) || [];

  const submitReviewMutation = useMutation({
    mutationFn: async ({ id, comment, isModification, pdfPath, pdfName, decisionPath, decisionName }: { 
      id: string; 
      comment: string; 
      isModification: boolean;
      pdfPath?: string;
      pdfName?: string;
      decisionPath?: string;
      decisionName?: string;
    }) => {
      return await apiRequest("PATCH", `/api/reviews/${id}/submit-review`, {
        commentaireReviewer: comment,
        ...(pdfPath && { rapportReviewerPath: pdfPath }),
        ...(pdfName && { rapportReviewerName: pdfName }),
        ...(decisionPath && { decisionFinalePath: decisionPath }),
        ...(decisionName && { decisionFinaleName: decisionName }),
      });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/reviews"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reviews/stats"] });
      setIsReviewDialogOpen(false);
      setReviewComment("");
      toast({
        title: variables.isModification ? "Review modifiée" : "Review soumise",
        description: variables.isModification 
          ? "La review a été modifiée avec succès."
          : "La review a été enregistrée avec succès.",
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

  const assignReviewerToReviewMutation = useMutation({
    mutationFn: async ({ reviewId, reviewerUserId }: { reviewId: string; reviewerUserId: string }) => {
      return await apiRequest("PATCH", `/api/reviews/${reviewId}/assign-reviewer`, {
        reviewerUserId,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reviews"] });
      setIsAssignDialogOpen(false);
      setSelectedReviewId(null);
      setSelectedReviewerUserId("");
      toast({
        title: "Reviewer assigné",
        description: "Le reviewer a été assigné avec succès.",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible d'assigner le reviewer.",
        variant: "destructive",
      });
    },
  });

  const assignReviewerToAuditMutation = useMutation({
    mutationFn: async ({ auditId, reviewerUserId }: { auditId: string; reviewerUserId: string }) => {
      return await apiRequest("PATCH", `/api/audits/${auditId}/assign-reviewer`, {
        reviewerUserId,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/audits"] });
      setIsAssignDialogOpen(false);
      setSelectedAuditId(null);
      setSelectedReviewerUserId("");
      toast({
        title: "Reviewer assigné",
        description: "Le reviewer a été assigné à l'audit avec succès.",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible d'assigner le reviewer à l'audit.",
        variant: "destructive",
      });
    },
  });

  const handleOpenAssignDialog = (reviewId: string | null, auditId: string | null, currentReviewerUserId?: string | null) => {
    setSelectedReviewId(reviewId);
    setSelectedAuditId(auditId);
    setSelectedReviewerUserId(currentReviewerUserId || "");
    setIsAssignDialogOpen(true);
  };

  const handleAssignReviewer = () => {
    if (selectedReviewerUserId) {
      if (selectedReviewId) {
        assignReviewerToReviewMutation.mutate({
          reviewId: selectedReviewId,
          reviewerUserId: selectedReviewerUserId,
        });
      } else if (selectedAuditId) {
        assignReviewerToAuditMutation.mutate({
          auditId: selectedAuditId,
          reviewerUserId: selectedReviewerUserId,
        });
      }
    }
  };

  const filteredRows = unifiedRows.filter((row) => {
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch = !searchTerm || 
      (row.auditCode ?? "").toLowerCase().includes(searchLower) ||
      (row.auditeurName ?? "").toLowerCase().includes(searchLower) ||
      (row.operateurName ?? "").toLowerCase().includes(searchLower) ||
      (row.reviewerName ?? "").toLowerCase().includes(searchLower);
    
    const matchesAuditeur = filterAuditeur === "all" || row.auditeurId === filterAuditeur;
    
    const matchesOperateur = filterOperateur === "all" || row.operateurId === filterOperateur;
    
    const matchesReviewer = filterReviewer === "all" || 
      row.reviewerName?.includes(filterReviewer) ||
      row.reviewerUserId === filterReviewer ||
      row.reviewerUserIds?.includes(filterReviewer);
    
    const matchesStatut = filterStatut === "all" ||
      (filterStatut === "en_attente_execution" && row.phase === "pending_audit") || 
      (filterStatut === "rapports_hors_delai" && row.statutRapport === "hors_delai") ||
      (filterStatut === "rapports_a_temps" && row.statutRapport === "a_temps") ||
      (filterStatut === "reviews_hors_delai" && row.statutReview === "hors_delai") ||
      (filterStatut === "reviews_a_temps" && row.statutReview === "a_temps") ||
      (filterStatut === "en_cours" && (row.statutRapport === "en_cours" || row.statutReview === "en_cours"));

    return matchesSearch && matchesAuditeur && matchesOperateur && matchesReviewer && matchesStatut;
  });

  const handleExportCSV = () => {
    if (filteredRows.length === 0) {
      toast({
        title: "Aucune donnée",
        description: "Aucune donnée à exporter.",
        variant: "destructive",
      });
      return;
    }

    const auditeurStats: Record<string, { total: number; horsDelai: number; aTemps: number }> = {};
    const reviewerStats: Record<string, { total: number; horsDelai: number; aTemps: number }> = {};

    filteredRows.forEach((row) => {
      if (row.phase !== "review") return;
      
      const auditeurName = row.auditeurName || "Inconnu";
      if (!auditeurStats[auditeurName]) {
        auditeurStats[auditeurName] = { total: 0, horsDelai: 0, aTemps: 0 };
      }
      auditeurStats[auditeurName].total++;
      if (row.statutRapport === "hors_delai") auditeurStats[auditeurName].horsDelai++;
      if (row.statutRapport === "a_temps") auditeurStats[auditeurName].aTemps++;

      if (row.reviewerName && row.statutReview !== "en_cours" && row.statutReview !== "en_attente") {
        if (!reviewerStats[row.reviewerName]) {
          reviewerStats[row.reviewerName] = { total: 0, horsDelai: 0, aTemps: 0 };
        }
        reviewerStats[row.reviewerName].total++;
        if (row.statutReview === "hors_delai") reviewerStats[row.reviewerName].horsDelai++;
        if (row.statutReview === "a_temps") reviewerStats[row.reviewerName].aTemps++;
      }
    });

    let csvContent = "STATISTIQUES DES DÉLAIS - EXPORT\n\n";
    csvContent += "=== RÉSUMÉ GLOBAL ===\n";
    csvContent += `Total audits terminés;${stats?.total || 0}\n`;
    csvContent += `Rapports hors délai;${stats?.rapportsHorsDelai || 0};${stats?.tauxRapportsHorsDelai || 0}%\n`;
    csvContent += `Reviews hors délai;${stats?.reviewsHorsDelai || 0};${stats?.tauxReviewsHorsDelai || 0}%\n\n`;

    csvContent += "=== CLASSEMENT AUDITEURS (Déclaration rapports) ===\n";
    csvContent += "Auditeur;Total;Hors délai;À temps;% Hors délai\n";
    Object.entries(auditeurStats)
      .sort((a, b) => (b[1].horsDelai / b[1].total) - (a[1].horsDelai / a[1].total))
      .forEach(([name, data]) => {
        const pct = data.total > 0 ? Math.round((data.horsDelai / data.total) * 100) : 0;
        csvContent += `${name};${data.total};${data.horsDelai};${data.aTemps};${pct}%\n`;
      });

    csvContent += "\n=== CLASSEMENT REVIEWERS ===\n";
    csvContent += "Reviewer;Total;Hors délai;À temps;% Hors délai\n";
    Object.entries(reviewerStats)
      .sort((a, b) => (b[1].horsDelai / b[1].total) - (a[1].horsDelai / a[1].total))
      .forEach(([name, data]) => {
        const pct = data.total > 0 ? Math.round((data.horsDelai / data.total) * 100) : 0;
        csvContent += `${name};${data.total};${data.horsDelai};${data.aTemps};${pct}%\n`;
      });

    csvContent += "\n=== DÉTAIL DES REVIEWS ===\n";
    csvContent += "Phase;Code Audit;Opérateur;Auditeur;Type Observation;Date Fin Audit;Statut Rapport;Date Déclaration;Statut Review;Reviewer\n";
    filteredRows.forEach((row) => {
      const phaseLabel = row.phase === "pending_audit" ? "En attente" : "Review";
      const dateFinAudit = row.dateExecution ? format(new Date(row.dateExecution), "dd/MM/yyyy", { locale: fr }) : "-";
      const dateDeclaration = row.dateDeclaration ? format(new Date(row.dateDeclaration), "dd/MM/yyyy", { locale: fr }) : "-";
      const statutRapport = row.statutRapport === "a_temps" ? "À temps" : row.statutRapport === "hors_delai" ? "Hors délai" : row.phase === "pending_audit" ? "-" : "En cours";
      const statutReview = row.statutReview === "a_temps" ? "À temps" : row.statutReview === "hors_delai" ? "Hors délai" : row.statutReview === "en_cours" ? "En cours" : row.phase === "pending_audit" ? "-" : "En attente";
      
      csvContent += `${phaseLabel};${row.auditCode || "-"};${row.operateurName || "-"};${row.auditeurName || "-"};${row.typeObservation || "-"};${dateFinAudit};${statutRapport};${dateDeclaration};${statutReview};${row.reviewerName || "-"}\n`;
    });

    const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `export-delais-${format(new Date(), "yyyy-MM-dd")}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast({
      title: "Export réussi",
      description: "Le fichier CSV a été téléchargé.",
    });
  };

  const handleOpenReviewDialog = (reviewId: string) => {
    setSelectedReviewId(reviewId);
    const existingReview = reviews?.find(r => r.id === reviewId);
    setReviewComment(existingReview?.commentaireReviewer || "");
    setPdfPath(existingReview?.rapportReviewerPath || null);
    setPdfName(existingReview?.rapportReviewerName || null);
    setDecisionPath(existingReview?.decisionFinalePath || null);
    setDecisionName(existingReview?.decisionFinaleName || null);
    setIsReviewDialogOpen(true);
  };

  const handleSubmitReview = () => {
    if (!selectedReviewId || !reviewComment.trim()) return;
    const existingReview = reviews?.find(r => r.id === selectedReviewId);
    const isModification = !!existingReview?.commentaireReviewer;
    submitReviewMutation.mutate({ 
      id: selectedReviewId, 
      comment: reviewComment, 
      isModification,
      pdfPath: pdfPath || undefined,
      pdfName: pdfName || undefined,
      decisionPath: decisionPath || undefined,
      decisionName: decisionName || undefined,
    });
  };

  const MONTH_NAMES = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];
  const COLORS = { aTemps: "#10b981", horsDelai: "#ef4444", enCours: "#3b82f6" };

  const monthlyTrends = reviews?.reduce((acc, r) => {
    if (!r.dateFinAudit) return acc;
    const date = new Date(r.dateFinAudit);
    const key = `${getYear(date)}-${String(getMonth(date) + 1).padStart(2, "0")}`;
    if (!acc[key]) {
      acc[key] = { 
        month: key, 
        label: `${MONTH_NAMES[getMonth(date)]} ${getYear(date)}`,
        rapportsATemps: 0, 
        rapportsHorsDelai: 0, 
        reviewsATemps: 0, 
        reviewsHorsDelai: 0 
      };
    }
    if (r.statutDelaiAuditeur === "a_temps") acc[key].rapportsATemps++;
    if (r.statutDelaiAuditeur === "hors_delai") acc[key].rapportsHorsDelai++;
    if (r.statutDelaiReviewer === "a_temps") acc[key].reviewsATemps++;
    if (r.statutDelaiReviewer === "hors_delai") acc[key].reviewsHorsDelai++;
    return acc;
  }, {} as Record<string, { month: string; label: string; rapportsATemps: number; rapportsHorsDelai: number; reviewsATemps: number; reviewsHorsDelai: number }>) || {};

  const monthlyData = Object.values(monthlyTrends)
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-12);

  const yearlyTrends = reviews?.reduce((acc, r) => {
    if (!r.dateFinAudit) return acc;
    const year = getYear(new Date(r.dateFinAudit)).toString();
    if (!acc[year]) {
      acc[year] = { year, rapportsATemps: 0, rapportsHorsDelai: 0, reviewsATemps: 0, reviewsHorsDelai: 0 };
    }
    if (r.statutDelaiAuditeur === "a_temps") acc[year].rapportsATemps++;
    if (r.statutDelaiAuditeur === "hors_delai") acc[year].rapportsHorsDelai++;
    if (r.statutDelaiReviewer === "a_temps") acc[year].reviewsATemps++;
    if (r.statutDelaiReviewer === "hors_delai") acc[year].reviewsHorsDelai++;
    return acc;
  }, {} as Record<string, { year: string; rapportsATemps: number; rapportsHorsDelai: number; reviewsATemps: number; reviewsHorsDelai: number }>) || {};

  const yearlyData = Object.values(yearlyTrends).sort((a, b) => a.year.localeCompare(b.year));

  const auditeurPerformance = reviews?.reduce((acc, r) => {
    const name = r.auditeur ? `${r.auditeur.prenom} ${r.auditeur.nom}` : "Inconnu";
    if (!acc[name]) {
      acc[name] = { name, total: 0, aTemps: 0, horsDelai: 0 };
    }
    acc[name].total++;
    if (r.statutDelaiAuditeur === "a_temps") acc[name].aTemps++;
    if (r.statutDelaiAuditeur === "hors_delai") acc[name].horsDelai++;
    return acc;
  }, {} as Record<string, { name: string; total: number; aTemps: number; horsDelai: number }>) || {};

  const auditeurData = Object.values(auditeurPerformance)
    .map(a => ({ ...a, tauxHorsDelai: a.total > 0 ? Math.round((a.horsDelai / a.total) * 100) : 0 }))
    .sort((a, b) => b.tauxHorsDelai - a.tauxHorsDelai)
    .slice(0, 10);

  const pieDataRapports = [
    { name: "À temps", value: stats?.rapportsATemps || 0, color: COLORS.aTemps },
    { name: "Hors délai", value: stats?.rapportsHorsDelai || 0, color: COLORS.horsDelai },
    { name: "En cours", value: stats?.rapportsEnCours || 0, color: COLORS.enCours },
  ].filter(d => d.value > 0);

  const pieDataReviews = [
    { name: "À temps", value: stats?.reviewsATemps || 0, color: COLORS.aTemps },
    { name: "Hors délai", value: stats?.reviewsHorsDelai || 0, color: COLORS.horsDelai },
    { name: "En cours", value: stats?.reviewsEnCours || 0, color: COLORS.enCours },
  ].filter(d => d.value > 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold">Suivi des Délais</h1>
          <p className="text-muted-foreground">
            Gestion des délais de déclaration de rapports et reviews
          </p>
        </div>
        <Button onClick={handleExportCSV} variant="outline" data-testid="button-export-csv">
          <Download className="w-4 h-4 mr-2" />
          Exporter CSV
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="stat-total-reviews">{stats?.total || 0}</div>
            <p className="text-xs text-muted-foreground">Audits terminés</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Rapports en cours</CardTitle>
            <Timer className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600" data-testid="stat-rapports-en-cours">{stats?.rapportsEnCours || 0}</div>
            <p className="text-xs text-muted-foreground">En attente de déclaration</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Rapports hors délai</CardTitle>
            <AlertCircle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600" data-testid="stat-rapports-hors-delai">{stats?.rapportsHorsDelai || 0}</div>
            <p className="text-xs text-muted-foreground">{stats?.tauxRapportsHorsDelai || 0}% du total</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Reviews hors délai</CardTitle>
            <AlertCircle className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600" data-testid="stat-reviews-hors-delai">{stats?.reviewsHorsDelai || 0}</div>
            <p className="text-xs text-muted-foreground">{stats?.tauxReviewsHorsDelai || 0}% des reviews</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            Tendances et Statistiques
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="monthly" className="w-full">
            <TabsList className="grid w-full grid-cols-4" data-testid="tabs-trends">
              <TabsTrigger value="monthly">Mensuel</TabsTrigger>
              <TabsTrigger value="yearly">Annuel</TabsTrigger>
              <TabsTrigger value="distribution">Répartition</TabsTrigger>
              <TabsTrigger value="ranking">Classement</TabsTrigger>
            </TabsList>
            
            <TabsContent value="monthly" className="pt-4">
              <div className="h-80">
                {monthlyData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="rapportsATemps" name="Rapports à temps" fill={COLORS.aTemps} />
                      <Bar dataKey="rapportsHorsDelai" name="Rapports hors délai" fill={COLORS.horsDelai} />
                      <Bar dataKey="reviewsATemps" name="Reviews à temps" stackId="reviews" fill="#34d399" />
                      <Bar dataKey="reviewsHorsDelai" name="Reviews hors délai" stackId="reviews" fill="#f87171" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground">
                    Aucune donnée disponible
                  </div>
                )}
              </div>
            </TabsContent>
            
            <TabsContent value="yearly" className="pt-4">
              <div className="h-80">
                {yearlyData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={yearlyData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="year" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="rapportsATemps" name="Rapports à temps" fill={COLORS.aTemps} />
                      <Bar dataKey="rapportsHorsDelai" name="Rapports hors délai" fill={COLORS.horsDelai} />
                      <Bar dataKey="reviewsATemps" name="Reviews à temps" fill="#34d399" />
                      <Bar dataKey="reviewsHorsDelai" name="Reviews hors délai" fill="#f87171" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground">
                    Aucune donnée disponible
                  </div>
                )}
              </div>
            </TabsContent>
            
            <TabsContent value="distribution" className="pt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <h4 className="text-center font-medium mb-4">Rapports</h4>
                  <div className="h-64">
                    {pieDataRapports.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieDataRapports}
                            cx="50%"
                            cy="50%"
                            labelLine={false}
                            label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                            outerRadius={80}
                            dataKey="value"
                          >
                            {pieDataRapports.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex items-center justify-center h-full text-muted-foreground">
                        Aucune donnée
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <h4 className="text-center font-medium mb-4">Reviews</h4>
                  <div className="h-64">
                    {pieDataReviews.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieDataReviews}
                            cx="50%"
                            cy="50%"
                            labelLine={false}
                            label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                            outerRadius={80}
                            dataKey="value"
                          >
                            {pieDataReviews.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex items-center justify-center h-full text-muted-foreground">
                        Aucune donnée
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </TabsContent>
            
            <TabsContent value="ranking" className="pt-4">
              <div className="space-y-4">
                <h4 className="font-medium">Classement auditeurs (% hors délai déclaration rapports)</h4>
                {auditeurData.length > 0 ? (
                  <div className="space-y-2">
                    {auditeurData.map((a, idx) => (
                      <div key={a.name} className="flex items-center gap-4" data-testid={`ranking-auditeur-${idx}`}>
                        <div className="w-6 text-center font-bold text-muted-foreground">{idx + 1}</div>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-center mb-1">
                            <span className="font-medium truncate">{a.name}</span>
                            <span className={`text-sm font-semibold ${a.tauxHorsDelai > 20 ? "text-red-600" : a.tauxHorsDelai > 10 ? "text-amber-600" : "text-emerald-600"}`}>
                              {a.tauxHorsDelai}%
                            </span>
                          </div>
                          <Progress 
                            value={a.tauxHorsDelai} 
                            className={`h-2 ${
                              a.tauxHorsDelai > 20 
                                ? "[&>div]:bg-red-500" 
                                : a.tauxHorsDelai > 10 
                                  ? "[&>div]:bg-amber-500"
                                  : "[&>div]:bg-emerald-500"
                            }`}
                          />
                          <p className="text-xs text-muted-foreground mt-1">
                            {a.horsDelai} hors délai / {a.total} total
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center text-muted-foreground py-8">
                    Aucune donnée disponible
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher par code, auditeur, opérateur..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
                data-testid="input-search-reviews"
              />
            </div>
            <div className="flex gap-2 flex-wrap">
              <Select value={filterAuditeur} onValueChange={setFilterAuditeur}>
                <SelectTrigger className="w-[160px]" data-testid="select-filter-auditeur">
                  <User className="w-4 h-4 mr-2" />
                  <SelectValue placeholder="Auditeur" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les auditeurs</SelectItem>
                  {auditeurs?.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.prenom} {a.nom}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filterOperateur} onValueChange={setFilterOperateur}>
                <SelectTrigger className="w-[160px]" data-testid="select-filter-operateur">
                  <Building2 className="w-4 h-4 mr-2" />
                  <SelectValue placeholder="Opérateur" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les opérateurs</SelectItem>
                  {operateurs?.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.nomOperateur}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filterReviewer} onValueChange={setFilterReviewer}>
                <SelectTrigger className="w-[160px]" data-testid="select-filter-reviewer">
                  <UserCheck className="w-4 h-4 mr-2" />
                  <SelectValue placeholder="Reviewer" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les reviewers</SelectItem>
                  {uniqueReviewers.map((r) => (
                    <SelectItem key={r.id} value={r.name}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filterStatut} onValueChange={setFilterStatut}>
                <SelectTrigger className="w-[200px]" data-testid="select-filter-statut">
                  <Filter className="w-4 h-4 mr-2" />
                  <SelectValue placeholder="Statut" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les statuts</SelectItem>
                  <SelectItem value="en_attente_execution">En attente d'exécution</SelectItem>
                  <SelectItem value="en_cours">En cours</SelectItem>
                  <SelectItem value="rapports_a_temps">Rapports à temps</SelectItem>
                  <SelectItem value="rapports_hors_delai">Rapports hors délai</SelectItem>
                  <SelectItem value="reviews_a_temps">Reviews à temps</SelectItem>
                  <SelectItem value="reviews_hors_delai">Reviews hors délai</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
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
                  <TableHead>Date inspection</TableHead>
                  <TableHead>Limite audit</TableHead>
                  <TableHead>Statut audit</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Fin audit</TableHead>
                  <TableHead>Délai rapport</TableHead>
                  <TableHead>Statut rapport</TableHead>
                  <TableHead>Délai review</TableHead>
                  <TableHead>Statut review</TableHead>
                  <TableHead>Reviewer</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={15} className="text-center py-8 text-muted-foreground">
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
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm">{row.auditCode || "-"}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="truncate max-w-[150px]">
                            {row.operateurName || "-"}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm">
                            {row.auditeurName || "-"}
                          </span>
                        </TableCell>
                        <TableCell className="font-mono text-sm capitalize">
                          {row.dateInspection 
                            ? formatDateInspection(row.dateInspection)
                            : "-"
                          }
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {row.dateLimiteAudit 
                            ? format(new Date(row.dateLimiteAudit), "dd/MM/yyyy", { locale: fr })
                            : "-"
                          }
                        </TableCell>
                        <TableCell>
                          {row.statutDelaiAudit ? (
                            <Badge className={
                              row.statutDelaiAudit === "a_temps" ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" :
                              row.statutDelaiAudit === "en_attente" ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200" :
                              "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
                            }>
                              {row.statutDelaiAudit === "a_temps" ? "À temps" : 
                               row.statutDelaiAudit === "en_attente" ? "En attente" : "Hors délai"}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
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
                          ) : row.statutRapport === "en_cours" && auditeurRemaining ? (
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
                          ) : row.statutReview === "en_cours" && reviewerRemaining ? (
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
                            getStatusBadge(row.statutReview, "reviewer")
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {row.reviewerName ? (
                              <span className="text-sm">{row.reviewerName}</span>
                            ) : (
                              <span className="text-sm text-muted-foreground">-</span>
                            )}
                            {isPending && row.audit ? (
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => handleOpenAssignDialog(null, row.audit!.id, row.reviewerUserIds?.[0] || null)}
                                data-testid={`button-assign-reviewer-${row.id}`}
                                title={row.reviewerName ? "Changer le reviewer" : "Assigner un reviewer"}
                              >
                                <UserCheck className="w-4 h-4 text-muted-foreground" />
                              </Button>
                            ) : row.review ? (
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => handleOpenAssignDialog(row.review!.id, null, row.reviewerUserId)}
                                data-testid={`button-assign-reviewer-${row.id}`}
                                title={row.reviewerUserId ? "Changer le reviewer" : "Assigner un reviewer"}
                              >
                                <UserCheck className="w-4 h-4 text-muted-foreground" />
                              </Button>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            {!isPending && row.review && (
                              <>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => {
                                    setSelectedDetailsReviewId(row.review!.id);
                                    setIsDetailsDialogOpen(true);
                                  }}
                                  data-testid={`button-details-${row.id}`}
                                  title="Voir les détails"
                                >
                                  <Eye className="w-4 h-4 text-blue-600" />
                                </Button>
                                {(row.rapportDeclare === "oui" && row.statutReview === "en_cours") || 
                                 row.statutReview === "en_attente" ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleOpenReviewDialog(row.review!.id)}
                                    data-testid={`button-submit-review-${row.id}`}
                                  >
                                    <MessageSquare className="w-4 h-4 mr-1" />
                                    Reviewer
                                  </Button>
                                ) : null}
                                {row.commentaireReviewer && (
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={() => {
                                      setSelectedReviewId(row.review!.id);
                                      setReviewComment(row.commentaireReviewer || "");
                                      setIsReviewDialogOpen(true);
                                    }}
                                    data-testid={`button-view-review-${row.id}`}
                                  >
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                  </Button>
                                )}
                              </>
                            )}
                          </div>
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

      <Dialog open={isReviewDialogOpen} onOpenChange={setIsReviewDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Soumettre une review</DialogTitle>
            <DialogDescription>
              Entrez votre commentaire de review pour cet audit.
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
                {/* Informations de contexte */}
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

                {/* Timer visuel pour le reviewer */}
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
                      <div className={`text-right ${
                        isOverdue ? "text-red-700 dark:text-red-400" : isUrgent ? "text-amber-700 dark:text-amber-400" : "text-blue-700 dark:text-blue-400"
                      }`}>
                        {isOverdue ? (
                          <span className="text-lg font-bold">Expiré</span>
                        ) : (
                          <>
                            <span className="text-2xl font-bold">{daysRemaining}</span>
                            <span className="text-sm ml-1">j</span>
                            {daysRemaining < 3 && (
                              <>
                                <span className="text-lg font-bold ml-2">{hoursRemaining}</span>
                                <span className="text-sm ml-1">h</span>
                              </>
                            )}
                          </>
                        )}
                      </div>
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
                    
                    <div className="flex justify-between mt-2 text-xs text-muted-foreground">
                      <span>Rapport déclaré: {startDate ? format(startDate, "d MMM", { locale: fr }) : "-"}</span>
                      <span>Limite: {deadline ? format(deadline, "d MMM", { locale: fr }) : "-"}</span>
                    </div>
                  </div>
                )}

                {/* Message si review déjà effectuée */}
                {isAlreadyReviewed && (
                  <div className="p-4 bg-emerald-50 dark:bg-emerald-950 rounded-lg border border-emerald-200 dark:border-emerald-800">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                      <div>
                        <p className="font-medium text-emerald-800 dark:text-emerald-200">
                          Review effectuée - Vous pouvez la modifier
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

                {/* Champ de saisie de la review */}
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Commentaire de review <span className="text-red-500">*</span>
                  </label>
                  <Textarea
                    placeholder="Votre commentaire de review..."
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    className="min-h-[120px]"
                    data-testid="textarea-review-comment"
                  />
                </div>

                {/* Upload de rapport PDF */}
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Rapport de review (PDF)
                  </label>
                  
                  {pdfPath ? (
                    <div className="flex items-center gap-2 p-3 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
                      <File className="h-5 w-5 text-blue-600" />
                      <span className="text-sm font-medium flex-1 truncate">
                        {pdfName || "Rapport PDF"}
                      </span>
                      <a
                        href={pdfPath}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:text-blue-800"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => {
                          setPdfPath(null);
                          setPdfName(null);
                        }}
                        data-testid="button-remove-pdf"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <PDFUploader
                      onGetUploadParameters={async (file) => {
                        const response = await fetch("/api/objects/upload", {
                          method: "POST",
                          credentials: "include",
                        });
                        const { uploadURL } = await response.json();
                        return {
                          method: "PUT" as const,
                          url: uploadURL,
                          headers: {
                            "Content-Type": file.type || "application/pdf",
                          },
                        };
                      }}
                      onComplete={(result) => {
                        const uploadedFile = result.successful?.[0];
                        if (uploadedFile?.uploadURL) {
                          const url = new URL(uploadedFile.uploadURL);
                          const path = url.origin + url.pathname;
                          setPdfPath(path);
                          setPdfName(uploadedFile.name || "rapport.pdf");
                          toast({
                            title: "PDF importé",
                            description: "Le rapport a été téléchargé avec succès.",
                          });
                        }
                      }}
                      variant="outline"
                      size="sm"
                    >
                      <Upload className="h-4 w-4 mr-2" />
                      Importer un rapport PDF
                    </PDFUploader>
                  )}
                </div>

                {/* Upload de décision finale */}
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Décision finale (PDF)
                  </label>
                  
                  {decisionPath ? (
                    <div className="flex items-center gap-2 p-3 bg-emerald-50 dark:bg-emerald-950 rounded-lg border border-emerald-200 dark:border-emerald-800">
                      <File className="h-5 w-5 text-emerald-600" />
                      <span className="text-sm font-medium flex-1 truncate">
                        {decisionName || "Décision finale PDF"}
                      </span>
                      <a
                        href={decisionPath}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-600 hover:text-emerald-800"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => {
                          setDecisionPath(null);
                          setDecisionName(null);
                        }}
                        data-testid="button-remove-decision-pdf"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <PDFUploader
                      onGetUploadParameters={async (file) => {
                        const response = await fetch("/api/objects/upload", {
                          method: "POST",
                          credentials: "include",
                        });
                        const { uploadURL } = await response.json();
                        return {
                          method: "PUT" as const,
                          url: uploadURL,
                          headers: {
                            "Content-Type": file.type || "application/pdf",
                          },
                        };
                      }}
                      onComplete={(result) => {
                        const uploadedFile = result.successful?.[0];
                        if (uploadedFile?.uploadURL) {
                          const url = new URL(uploadedFile.uploadURL);
                          const path = url.origin + url.pathname;
                          setDecisionPath(path);
                          setDecisionName(uploadedFile.name || "decision.pdf");
                          toast({
                            title: "PDF importé",
                            description: "La décision finale a été téléchargée avec succès.",
                          });
                        }
                      }}
                      variant="outline"
                      size="sm"
                    >
                      <Upload className="h-4 w-4 mr-2" />
                      Importer la décision finale
                    </PDFUploader>
                  )}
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
                setPdfPath(null);
                setPdfName(null);
                setDecisionPath(null);
                setDecisionName(null);
              }}
              data-testid="button-cancel-review"
            >
              Annuler
            </Button>
            <Button
              onClick={handleSubmitReview}
              disabled={!reviewComment.trim() || submitReviewMutation.isPending}
              data-testid="button-confirm-review"
            >
              {submitReviewMutation.isPending 
                ? "Envoi..." 
                : reviews?.find(r => r.id === selectedReviewId)?.commentaireReviewer 
                  ? "Modifier la review" 
                  : "Soumettre la review"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Assigner un reviewer</DialogTitle>
            <DialogDescription>
              Sélectionnez un reviewer pour cet audit.
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            <Select value={selectedReviewerUserId} onValueChange={setSelectedReviewerUserId}>
              <SelectTrigger data-testid="select-assign-reviewer">
                <SelectValue placeholder="Sélectionner un reviewer" />
              </SelectTrigger>
              <SelectContent>
                {reviewerUsers?.filter(r => r.statut === "actif").map((reviewer) => (
                  <SelectItem key={reviewer.id} value={reviewer.id}>
                    {reviewer.firstName} {reviewer.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(!reviewerUsers || reviewerUsers.filter(r => r.statut === "actif").length === 0) && (
              <p className="text-sm text-muted-foreground mt-2">
                Aucun reviewer actif disponible. Créez des comptes reviewers depuis le menu Reviewers.
              </p>
            )}
          </div>
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsAssignDialogOpen(false);
                setSelectedReviewerUserId("");
              }}
              data-testid="button-cancel-assign"
            >
              Annuler
            </Button>
            <Button
              onClick={handleAssignReviewer}
              disabled={!selectedReviewerUserId || assignReviewerToReviewMutation.isPending || assignReviewerToAuditMutation.isPending}
              data-testid="button-confirm-assign"
            >
              {(assignReviewerToReviewMutation.isPending || assignReviewerToAuditMutation.isPending) ? "Assignation..." : "Assigner"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de détails complet de la review */}
      <Dialog open={isDetailsDialogOpen} onOpenChange={(open) => {
        setIsDetailsDialogOpen(open);
        if (!open) setSelectedDetailsReviewId(null);
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Détails de la review - {detailedReview?.audit?.code || ""}
            </DialogTitle>
          </DialogHeader>
          
          <ScrollArea className="max-h-[70vh] pr-4">
            {isLoadingDetails ? (
              <div className="space-y-4">
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
              </div>
            ) : detailedReview ? (
              <div className="space-y-6">
                {/* Section 1: Informations relatives à l'inspection */}
                <div className="space-y-3">
                  <h3 className="font-semibold text-lg flex items-center gap-2 text-primary">
                    <Calendar className="h-5 w-5" />
                    Informations relatives à l'inspection
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 p-4 bg-muted/50 rounded-lg">
                    <div>
                      <p className="text-xs text-muted-foreground">Date du plan d'inspection</p>
                      <p className="font-medium">
                        {detailedReview.audit?.dateAudit 
                          ? formatDateInspection(detailedReview.audit.dateAudit)
                          : "-"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Type d'inspection</p>
                      <p className="font-medium">{detailedReview.audit?.typeInspection || "-"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Date d'exécution</p>
                      <p className="font-medium">
                        {detailedReview.dateFinAudit 
                          ? format(new Date(detailedReview.dateFinAudit), "dd/MM/yyyy", { locale: fr })
                          : "-"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Note en cas de variation</p>
                      <p className="font-medium text-sm">{detailedReview.audit?.observations || "-"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Auditeur actuel</p>
                      <p className="font-medium">
                        {detailedReview.auditeur 
                          ? `${detailedReview.auditeur.prenom} ${detailedReview.auditeur.nom}`
                          : "-"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Risque</p>
                      <Badge className={
                        detailedReview.operateur?.riskLevel === "eleve" 
                          ? "bg-red-100 text-red-800" 
                          : detailedReview.operateur?.riskLevel === "moyen"
                            ? "bg-yellow-100 text-yellow-800"
                            : "bg-green-100 text-green-800"
                      }>
                        {detailedReview.operateur?.riskLevel || "-"}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Statut rapport auditeur</p>
                      {getStatusBadge(detailedReview.statutDelaiAuditeur, "auditeur")}
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Statut review</p>
                      {getStatusBadge(detailedReview.statutDelaiReviewer, "reviewer")}
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Reviewer</p>
                      <p className="font-medium">
                        {detailedReview.reviewer 
                          ? `${detailedReview.reviewer.firstName || ""} ${detailedReview.reviewer.lastName || ""}`.trim() || detailedReview.reviewer.email
                          : detailedReview.reviewerName || "-"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Type de rapport</p>
                      <p className="font-medium">{detailedReview.programmeCertification?.nom || "-"}</p>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Section 2: Revue d'inspection */}
                <div className="space-y-3">
                  <h3 className="font-semibold text-lg flex items-center gap-2 text-primary">
                    <CheckCircle2 className="h-5 w-5" />
                    Revue d'inspection
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 p-4 bg-muted/50 rounded-lg">
                    <div>
                      <p className="text-xs text-muted-foreground">Revue</p>
                      {detailedReview.rapportReviewerPath ? (
                        <a 
                          href={detailedReview.rapportReviewerPath} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-blue-600 hover:underline text-sm"
                        >
                          <Download className="h-4 w-4" />
                          Télécharger
                        </a>
                      ) : (
                        <span className="text-muted-foreground">Non disponible</span>
                      )}
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Revue corrigée</p>
                      <p className="font-medium">
                        {detailedReview.commentaireReviewer ? "Corrigée" : "Non corrigée"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Décision</p>
                      {detailedReview.decisionFinalePath ? (
                        <a 
                          href={detailedReview.decisionFinalePath} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-emerald-600 hover:underline text-sm"
                        >
                          <Download className="h-4 w-4" />
                          Télécharger décision
                        </a>
                      ) : (
                        <span className="text-muted-foreground">Aucune décision prise</span>
                      )}
                    </div>
                    <div className="col-span-full">
                      <p className="text-xs text-muted-foreground">Commentaire du reviewer</p>
                      <p className="font-medium text-sm whitespace-pre-wrap">
                        {detailedReview.commentaireReviewer || "-"}
                      </p>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Section 3: Aperçus de l'inspection */}
                <div className="space-y-3">
                  <h3 className="font-semibold text-lg flex items-center gap-2 text-primary">
                    <Image className="h-5 w-5" />
                    Aperçus de l'inspection
                  </h3>
                  <div className="p-4 bg-muted/50 rounded-lg space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-muted-foreground">Type d'observation</p>
                        <div className="mt-1">{getTypeObservationBadge(detailedReview.typeObservation)}</div>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Note d'observation</p>
                        <p className="font-medium text-sm whitespace-pre-wrap">
                          {detailedReview.noteObservation || "-"}
                        </p>
                      </div>
                    </div>
                    
                    <div>
                      <p className="text-xs text-muted-foreground mb-2">Pièces jointes (Photos)</p>
                      {detailedReview.audit?.photos && detailedReview.audit.photos.length > 0 ? (
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                          {detailedReview.audit.photos.map((photo) => (
                            <a
                              key={photo.id}
                              href={photo.lienPhoto || "#"}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 border rounded-lg hover:bg-muted/80 flex items-center gap-2 text-sm"
                            >
                              <Image className="h-4 w-4 text-muted-foreground" />
                              <span className="truncate">{photo.description || "Photo"}</span>
                              <ExternalLink className="h-3 w-3 ml-auto" />
                            </a>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-sm">Aucune photo</span>
                      )}
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Section 4: Informations relatives à l'échantillonnage */}
                <div className="space-y-3">
                  <h3 className="font-semibold text-lg flex items-center gap-2 text-primary">
                    <FlaskConical className="h-5 w-5" />
                    Informations relatives à l'échantillonnage
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 p-4 bg-muted/50 rounded-lg">
                    <div>
                      <p className="text-xs text-muted-foreground">Substance à rechercher</p>
                      <p className="font-medium">{detailedReview.audit?.substanceRecherche || "-"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Type d'échantillon</p>
                      <p className="font-medium capitalize">
                        {detailedReview.audit?.typeEchantillon === "ppca" 
                          ? "PPCA" 
                          : detailedReview.audit?.typeEchantillon === "auditeur"
                            ? "Inspecteur"
                            : detailedReview.audit?.typeEchantillon || "-"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Nombre d'échantillons</p>
                      <p className="font-medium">{detailedReview.audit?.nombreEchantillons || "-"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Produit</p>
                      <p className="font-medium">{detailedReview.audit?.produit || "-"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Laboratoire</p>
                      <p className="font-medium">{detailedReview.audit?.laboratoire || "-"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Date d'échantillonnage</p>
                      <p className="font-medium">
                        {detailedReview.audit?.dateEchantillonnage 
                          ? format(new Date(detailedReview.audit.dateEchantillonnage), "dd/MM/yyyy", { locale: fr })
                          : "-"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Multirésidu</p>
                      <p className="font-medium capitalize">{detailedReview.audit?.multiresidue || "-"}</p>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Section 5: Informations relatives aux non-conformités */}
                <div className="space-y-3">
                  <h3 className="font-semibold text-lg flex items-center gap-2 text-primary">
                    <AlertTriangle className="h-5 w-5" />
                    Informations relatives aux non-conformités
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 p-4 bg-muted/50 rounded-lg">
                    <div>
                      <p className="text-xs text-muted-foreground">Non-conformité détectée lors de l'inspection</p>
                      <Badge className={
                        detailedReview.typeObservation === "AucunNC"
                          ? "bg-green-100 text-green-800"
                          : detailedReview.typeObservation
                            ? "bg-red-100 text-red-800"
                            : "bg-gray-100 text-gray-800"
                      }>
                        {detailedReview.typeObservation && detailedReview.typeObservation !== "AucunNC" 
                          ? "Oui" 
                          : "Non"}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Type</p>
                      <div className="mt-1">{getTypeObservationBadge(detailedReview.typeObservation)}</div>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Nombre</p>
                      <p className="font-medium">
                        {detailedReview.typeObservation && detailedReview.typeObservation !== "AucunNC" 
                          ? "1" 
                          : "0"}
                      </p>
                    </div>
                    <div className="col-span-full">
                      <p className="text-xs text-muted-foreground">Note</p>
                      <div className="mt-1 p-3 bg-amber-50 dark:bg-amber-950/30 rounded border border-amber-200 dark:border-amber-800">
                        <p className="font-medium text-sm whitespace-pre-wrap">
                          {detailedReview.noteObservation || "Aucune note"}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground">Aucune donnée disponible</p>
            )}
          </ScrollArea>
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setIsDetailsDialogOpen(false)}
              data-testid="button-close-details"
            >
              Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
