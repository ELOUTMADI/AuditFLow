import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Search, Calendar as CalendarIcon, MapPin, FileText, Image as ImageIcon, ChevronDown, FlaskConical, X, CheckCircle, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Audit, InsertAudit, CreateAuditWithAuditeurs, UpdateAuditWithAuditeurs, Auditeur, SiteAudit, TypeAudit, PhotoAudit, Operateur, User, Laboratoire } from "@shared/schema";
import { useForm } from "react-hook-form";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createAuditWithAuditeursSchema, updateAuditWithAuditeursSchema } from "@shared/schema";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { formatDateInspection, calculateAuditDeadline } from "@/lib/utils";

type AuditWithDetails = Audit & {
  nomSite?: string;
  nomTypeAudit?: string;
  operateur?: Operateur;
  auditeurs?: Auditeur[];
  rapportDeclare?: string;
};

// Fonction pour traduire les niveaux de risque en français
const translateRiskLevel = (riskLevel: string | undefined | null): string => {
  if (!riskLevel) return "-";
  const translations: Record<string, string> = {
    "Low": "Faible",
    "Medium": "Moyen",
    "High": "Élevé",
    "pas encore affecté": "Pas encore affecté"
  };
  return translations[riskLevel] || riskLevel;
};

// Fonction pour traduire les types d'observation
const translateTypeObservation = (type: string | undefined | null): string => {
  if (!type) return "-";
  const translations: Record<string, string> = {
    "AucunNC": "Aucun Non-conformité (NC)",
    "InobservationNCMineure": "Inobservation ou NC mineure",
    "IrregulariteInfraction": "Irrégularité / Infraction"
  };
  return translations[type] || type;
};

type ReviewInfo = {
  id: string;
  typeObservation?: string | null;
  noteObservation?: string | null;
  rapportDeclare?: string | null;
  dateDeclarationRapport?: Date | string | null;
  statutDelaiAuditeur?: string | null;
  dateLimiteDeclarationRapport?: Date | string | null;
};

type AuditDetails = Audit & {
  photos: PhotoAudit[];
  site?: SiteAudit | null;
  typeAudit?: TypeAudit | null;
  auditeurs?: Auditeur[];
  operateur?: Operateur | null;
  review?: ReviewInfo | null;
};

export default function AuditsPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedAuditId, setSelectedAuditId] = useState<string | null>(null);
  const [isEditingAudit, setIsEditingAudit] = useState(false);
  const [filterOperateur, setFilterOperateur] = useState<string>("all");
  const [filterRisk, setFilterRisk] = useState<string>("all");
  const [filterTypeInspection, setFilterTypeInspection] = useState<string>("all");
  const [filterCertificate, setFilterCertificate] = useState<string>("all");
  const [filterYear, setFilterYear] = useState<string>("all");
  const [auditeurCodesInput, setAuditeurCodesInput] = useState("");
  const [editAuditeurCodesInput, setEditAuditeurCodesInput] = useState("");
  const [selectedReviewerIds, setSelectedReviewerIds] = useState<string[]>([]);
  const [editSelectedReviewerIds, setEditSelectedReviewerIds] = useState<string[]>([]);
  
  // Filtres de colonnes
  const [columnFilters, setColumnFilters] = useState({
    code: "",
    operateur: "",
    auditeurs: "",
    risk: "",
    typeInspection: "",
    typeVisite: "",
    dateInspection: "",
    statutDelai: "",
    dateExecution: "",
    certificateProgramme: "",
  });
  const { toast } = useToast();

  const { data: audits, isLoading } = useQuery<AuditWithDetails[]>({
    queryKey: ["/api/audits"],
  });

  const { data: auditeurs } = useQuery<Auditeur[]>({
    queryKey: ["/api/auditeurs"],
  });

  const { data: sites } = useQuery<SiteAudit[]>({
    queryKey: ["/api/sites"],
  });

  const { data: typesAudit } = useQuery<TypeAudit[]>({
    queryKey: ["/api/types-audit"],
  });

  const { data: operateurs } = useQuery<Operateur[]>({
    queryKey: ["/api/operateurs"],
  });

  const { data: reviewers } = useQuery<User[]>({
    queryKey: ["/api/reviewers"],
  });

  const { data: laboratoires } = useQuery<Laboratoire[]>({
    queryKey: ["/api/laboratoires"],
  });

  const { data: auditDetails, isLoading: isLoadingDetails, isError: isErrorDetails } = useQuery<AuditDetails>({
    queryKey: ["/api/audits", selectedAuditId, "details"],
    queryFn: async ({ queryKey }) => {
      const [_base, auditId] = queryKey;
      if (!auditId) throw new Error("No audit ID");
      const res = await fetch(`/api/audits/${auditId}/details`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch audit details");
      return res.json();
    },
    enabled: !!selectedAuditId,
  });

  useEffect(() => {
    return () => {
      if (selectedAuditId) {
        queryClient.removeQueries({ queryKey: ["/api/audits", selectedAuditId, "details"], exact: true });
      }
    };
  }, [selectedAuditId]);

  const form = useForm<CreateAuditWithAuditeurs>({
    resolver: zodResolver(createAuditWithAuditeursSchema),
    defaultValues: {
      code: "",
      idOperateur: "",
      echantillonnage: null,
      nombreEchantillons: null,
      produit: null,
      laboratoire: null,
      substanceRecherche: null,
      multiresidue: null,
      dateEchantillonnage: null,
      typeEchantillon: null,
      typeInspection: undefined,
      typeVisite: undefined,
      statutAudit: "new operator",
      idAuditeurs: [],
      reviewerUserIds: [],
      dateAudit: new Date(),
      observations: null,
      imageUrl: null,
      sampling: null,
    },
  });

  const editForm = useForm<UpdateAuditWithAuditeurs>({
    resolver: zodResolver(updateAuditWithAuditeursSchema),
    defaultValues: {
      code: "",
      idOperateur: "",
      echantillonnage: null,
      nombreEchantillons: null,
      produit: null,
      laboratoire: null,
      substanceRecherche: null,
      multiresidue: null,
      dateEchantillonnage: null,
      typeEchantillon: null,
      typeInspection: undefined,
      typeVisite: undefined,
      statutAudit: "new operator",
      idAuditeurs: [],
      reviewerUserIds: [],
      dateAudit: new Date(),
      observations: null,
      imageUrl: null,
      sampling: null,
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: CreateAuditWithAuditeurs) => {
      await apiRequest("POST", "/api/audits", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/audits"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      toast({
        title: "Audit créé",
        description: "L'audit a été créé et assigné avec succès",
      });
      setIsDialogOpen(false);
      form.reset();
      setAuditeurCodesInput("");
    },
  });

  const updateAuditMutation = useMutation({
    mutationFn: async (data: UpdateAuditWithAuditeurs) => {
      if (!selectedAuditId) throw new Error("No audit selected");
      await apiRequest("PATCH", `/api/audits/${selectedAuditId}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/audits"] });
      queryClient.invalidateQueries({ queryKey: ["/api/audits", selectedAuditId, "details"] });
      toast({
        title: "Audit modifié",
        description: "L'audit a été modifié avec succès",
      });
      setIsEditingAudit(false);
    },
    onError: (error: any) => {
      const errorMessage = error?.response?.data?.error || "Une erreur s'est produite lors de la modification de l'audit";
      toast({
        title: "Erreur",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (data: CreateAuditWithAuditeurs) => {
    createMutation.mutate(data);
  };

  const handleEditSubmit = (data: UpdateAuditWithAuditeurs) => {
    // Build payload explicitly, converting undefined to null for optional fields
    // This ensures cleared fields are transmitted as null (not omitted)
    const payload: any = {
      // Required fields
      code: data.code,
      idOperateur: data.idOperateur,
      // Ensure dateAudit is a Date object (may be string from API or Date from Zod)
      dateAudit: data.dateAudit instanceof Date ? data.dateAudit : new Date(data.dateAudit),
      statutAudit: data.statutAudit,
      // Optional fields - convert undefined to null
      idSiteAudit: data.idSiteAudit ?? null,
      idTypeAudit: data.idTypeAudit ?? null,
      echantillonnage: data.echantillonnage ?? null,
      laboratoire: data.laboratoire ?? null,
      typeInspection: data.typeInspection ?? null,
      typeVisite: data.typeVisite ?? null,
      observations: data.observations ?? null,
      latitude: data.latitude ?? null,
      longitude: data.longitude ?? null,
      idAuditeurs: data.idAuditeurs,
      reviewerUserIds: data.reviewerUserIds ?? [],
    };
    updateAuditMutation.mutate(payload);
  };

  const handleEditAudit = () => {
    if (!auditDetails) return;
    
    // Convertir les anciens statuts vers les nouveaux si nécessaire
    type ValidStatut = "new operator" | "variation" | "phase de surveillance" | "investigation";
    const validStatuts: ValidStatut[] = ["new operator", "variation", "phase de surveillance", "investigation"];
    const statutToUse: ValidStatut = validStatuts.includes(auditDetails.statutAudit as ValidStatut) 
      ? (auditDetails.statutAudit as ValidStatut)
      : "new operator";
    
    // Initialize edit auditeur codes input with existing auditeur codes
    const existingCodes = auditDetails.auditeurs?.map(a => a.code).join(", ") || "";
    setEditAuditeurCodesInput(existingCodes);
    
    // Initialize reviewer user IDs from audit
    const existingReviewerIds = auditDetails.reviewerUserIds || [];
    setEditSelectedReviewerIds(existingReviewerIds);
    
    editForm.reset({
      code: auditDetails.code,
      idOperateur: auditDetails.idOperateur,
      idSiteAudit: auditDetails.idSiteAudit || undefined,
      idTypeAudit: auditDetails.idTypeAudit || undefined,
      echantillonnage: auditDetails.echantillonnage || undefined,
      nombreEchantillons: auditDetails.nombreEchantillons || undefined,
      laboratoire: auditDetails.laboratoire || undefined,
      typeInspection: auditDetails.typeInspection || undefined,
      typeVisite: auditDetails.typeVisite || undefined,
      statutAudit: statutToUse,
      idAuditeurs: auditDetails.auditeurs?.map(a => a.id) || [],
      reviewerUserIds: existingReviewerIds,
      dateAudit: auditDetails.dateAudit,
      observations: auditDetails.observations || undefined,
      imageUrl: auditDetails.imageUrl || undefined,
    });
    setIsEditingAudit(true);
  };

  // Get available years from audits
  const availableYears = Array.from(
    new Set(audits?.map(a => new Date(a.dateAudit).getFullYear()) || [])
  ).sort((a, b) => b - a);

  const filteredAudits = audits?.filter((a) => {
    // Year filter
    const matchesYear = filterYear === "all" || 
      new Date(a.dateAudit).getFullYear().toString() === filterYear;
    
    // Filtres de colonnes
    const matchesCode = columnFilters.code === "" || 
      a.code?.toLowerCase().includes(columnFilters.code.toLowerCase());
    
    const matchesOperateur = columnFilters.operateur === "" || 
      a.operateur?.nomOperateur?.toLowerCase().includes(columnFilters.operateur.toLowerCase());
    
    const matchesAuditeurs = columnFilters.auditeurs === "" || 
      a.auditeurs?.some(aud => 
        aud.code?.toLowerCase().includes(columnFilters.auditeurs.toLowerCase()) ||
        `${aud.prenom} ${aud.nom}`.toLowerCase().includes(columnFilters.auditeurs.toLowerCase())
      );
    
    const matchesRisk = columnFilters.risk === "" || 
      a.operateur?.riskLevel === columnFilters.risk;
    
    const matchesTypeInspection = columnFilters.typeInspection === "" || 
      a.typeInspection === columnFilters.typeInspection;
    
    const matchesTypeVisite = columnFilters.typeVisite === "" || 
      a.typeVisite === columnFilters.typeVisite;
    
    const dateInspectionStr = a.dateAudit ? formatDateInspection(a.dateAudit) : "";
    const matchesDateInspection = columnFilters.dateInspection === "" || 
      dateInspectionStr.toLowerCase().includes(columnFilters.dateInspection.toLowerCase());
    
    // Filtre par statut de délai
    const deadlineInfo = a.dateAudit ? calculateAuditDeadline(a.dateAudit, a.dateExecution, a.rapportDeclare) : null;
    const matchesStatutDelai = columnFilters.statutDelai === "" || 
      deadlineInfo?.status === columnFilters.statutDelai;
    
    const dateExecutionStr = a.dateExecution ? format(new Date(a.dateExecution), "dd/MM/yyyy", { locale: fr }) : "";
    const matchesDateExecution = columnFilters.dateExecution === "" || 
      dateExecutionStr.includes(columnFilters.dateExecution);
    
    const matchesCertificate = columnFilters.certificateProgramme === "" || 
      a.operateur?.certificateProgramme?.toLowerCase().includes(columnFilters.certificateProgramme.toLowerCase());
    
    return matchesYear && matchesCode && matchesOperateur && matchesAuditeurs && matchesRisk && 
           matchesTypeInspection && matchesTypeVisite && matchesDateInspection && 
           matchesStatutDelai && matchesDateExecution && matchesCertificate;
  });

  const getStatusBadge = (statut: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      "new operator": { label: "New Operator", className: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
      "variation": { label: "Variation", className: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200" },
      "phase de surveillance": { label: "Phase de surveillance", className: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200" },
      "investigation": { label: "Investigation", className: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200" },
    };
    const variant = variants[statut] || variants["new operator"];
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold mb-1">Audits</h1>
          <p className="text-xs text-muted-foreground">
            Créez et gérez les audits assignés aux auditeurs
          </p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Select value={filterYear} onValueChange={setFilterYear}>
            <SelectTrigger className="w-32" data-testid="filter-year">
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
          <Button
            onClick={() => {
              form.reset();
              setAuditeurCodesInput("");
              setIsDialogOpen(true);
            }}
            data-testid="button-create-audit"
            className="flex-1 sm:flex-none"
          >
            <Plus className="w-4 h-4 mr-2" />
            Nouvel Audit
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6">
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Opérateur</TableHead>
                    <TableHead>Auditeurs</TableHead>
                    <TableHead>Risque</TableHead>
                    <TableHead>Type d'inspection</TableHead>
                    <TableHead>Type de visite</TableHead>
                    <TableHead>Date d'inspection</TableHead>
                    <TableHead>Date limite</TableHead>
                    <TableHead>Statut délai</TableHead>
                    <TableHead>Date d'exécution</TableHead>
                    <TableHead>Programme de certification</TableHead>
                  </TableRow>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="py-2">
                      <Input
                        placeholder="Filtrer..."
                        value={columnFilters.code}
                        onChange={(e) => setColumnFilters({...columnFilters, code: e.target.value})}
                        className="h-8 text-xs"
                        data-testid="filter-code"
                      />
                    </TableHead>
                    <TableHead className="py-2">
                      <Input
                        placeholder="Filtrer..."
                        value={columnFilters.operateur}
                        onChange={(e) => setColumnFilters({...columnFilters, operateur: e.target.value})}
                        className="h-8 text-xs"
                        data-testid="filter-operateur"
                      />
                    </TableHead>
                    <TableHead className="py-2">
                      <Input
                        placeholder="Filtrer..."
                        value={columnFilters.auditeurs}
                        onChange={(e) => setColumnFilters({...columnFilters, auditeurs: e.target.value})}
                        className="h-8 text-xs"
                        data-testid="filter-auditeurs"
                      />
                    </TableHead>
                    <TableHead className="py-2">
                      <Select
                        value={columnFilters.risk || "all"}
                        onValueChange={(value) => setColumnFilters({...columnFilters, risk: value === "all" ? "" : value})}
                      >
                        <SelectTrigger className="h-8 text-xs" data-testid="filter-risk">
                          <SelectValue placeholder="Tous" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Tous</SelectItem>
                          <SelectItem value="Low">Faible</SelectItem>
                          <SelectItem value="Medium">Moyen</SelectItem>
                          <SelectItem value="High">Élevé</SelectItem>
                          <SelectItem value="pas encore affecté">Pas encore affecté</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableHead>
                    <TableHead className="py-2">
                      <Select
                        value={columnFilters.typeInspection || "all"}
                        onValueChange={(value) => setColumnFilters({...columnFilters, typeInspection: value === "all" ? "" : value})}
                      >
                        <SelectTrigger className="h-8 text-xs" data-testid="filter-type-inspection">
                          <SelectValue placeholder="Tous" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Tous</SelectItem>
                          <SelectItem value="Phase initiale">Phase initiale</SelectItem>
                          <SelectItem value="Surveillance">Surveillance</SelectItem>
                          <SelectItem value="Investigation">Investigation</SelectItem>
                          <SelectItem value="Additionnel">Additionnel</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableHead>
                    <TableHead className="py-2">
                      <Select
                        value={columnFilters.typeVisite || "all"}
                        onValueChange={(value) => setColumnFilters({...columnFilters, typeVisite: value === "all" ? "" : value})}
                      >
                        <SelectTrigger className="h-8 text-xs" data-testid="filter-type-visite">
                          <SelectValue placeholder="Tous" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Tous</SelectItem>
                          <SelectItem value="A">Annoncée</SelectItem>
                          <SelectItem value="NA">Non Annoncée</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableHead>
                    <TableHead className="py-2">
                      <Input
                        placeholder="Filtrer..."
                        value={columnFilters.dateInspection}
                        onChange={(e) => setColumnFilters({...columnFilters, dateInspection: e.target.value})}
                        className="h-8 text-xs"
                        data-testid="filter-date-inspection"
                      />
                    </TableHead>
                    <TableHead className="py-2">
                    </TableHead>
                    <TableHead className="py-2">
                      <Select
                        value={columnFilters.statutDelai || "all"}
                        onValueChange={(value) => setColumnFilters({...columnFilters, statutDelai: value === "all" ? "" : value})}
                      >
                        <SelectTrigger className="h-8 text-xs" data-testid="filter-statut-delai">
                          <SelectValue placeholder="Tous" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Tous</SelectItem>
                          <SelectItem value="a_temps">À temps</SelectItem>
                          <SelectItem value="en_attente">En attente</SelectItem>
                          <SelectItem value="hors_delai">Hors délai</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableHead>
                    <TableHead className="py-2">
                      <Input
                        placeholder="Filtrer..."
                        value={columnFilters.dateExecution}
                        onChange={(e) => setColumnFilters({...columnFilters, dateExecution: e.target.value})}
                        className="h-8 text-xs"
                        data-testid="filter-date-execution"
                      />
                    </TableHead>
                    <TableHead className="py-2">
                      <Input
                        placeholder="Filtrer..."
                        value={columnFilters.certificateProgramme}
                        onChange={(e) => setColumnFilters({...columnFilters, certificateProgramme: e.target.value})}
                        className="h-8 text-xs"
                        data-testid="filter-certificate"
                      />
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAudits?.map((audit) => (
                    <TableRow 
                      key={audit.id} 
                      data-testid={`row-audit-${audit.id}`}
                      className="cursor-pointer hover-elevate"
                      onClick={() => setSelectedAuditId(audit.id)}
                    >
                      <TableCell className="font-mono font-semibold">
                        {audit.code || "-"}
                      </TableCell>
                      <TableCell className="font-medium">
                        {audit.operateur?.nomOperateur || "-"}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {audit.auditeurs && audit.auditeurs.length > 0 ? (
                            audit.auditeurs.map((aud) => (
                              <Badge key={aud.id} variant="secondary" className="text-xs">
                                {aud.code}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-muted-foreground text-sm">-</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {audit.operateur?.riskLevel ? (
                          <Badge variant="outline">{translateRiskLevel(audit.operateur.riskLevel)}</Badge>
                        ) : "-"}
                      </TableCell>
                      <TableCell>
                        {audit.typeInspection || "-"}
                      </TableCell>
                      <TableCell>
                        {audit.typeVisite ? (
                          <Badge variant={audit.typeVisite === "A" ? "default" : "secondary"}>
                            {audit.typeVisite === "A" ? "Annoncée" : "Non Annoncée"}
                          </Badge>
                        ) : "-"}
                      </TableCell>
                      <TableCell className="font-mono text-sm capitalize">
                        {formatDateInspection(audit.dateAudit)}
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {(() => {
                          const info = calculateAuditDeadline(audit.dateAudit, audit.dateExecution, audit.rapportDeclare);
                          return info.formattedDeadline;
                        })()}
                      </TableCell>
                      <TableCell>
                        {(() => {
                          const info = calculateAuditDeadline(audit.dateAudit, audit.dateExecution, audit.rapportDeclare);
                          const variants: Record<string, string> = {
                            "a_temps": "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
                            "en_attente": "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
                            "hors_delai": "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
                          };
                          return (
                            <Badge className={variants[info.status]}>
                              {info.statusLabel}
                            </Badge>
                          );
                        })()}
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {audit.dateExecution ? (
                          format(new Date(audit.dateExecution), "dd/MM/yyyy 'à' HH:mm", { locale: fr })
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        {audit.operateur?.certificateProgramme || "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Créer un nouvel audit</DialogTitle>
            <DialogDescription>
              Assignez un audit à un auditeur pour un site spécifique
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4 max-h-[70vh] overflow-y-auto px-1">
              <FormField
                control={form.control}
                name="idOperateur"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Opérateur *</FormLabel>
                    <Select 
                      onValueChange={(value) => {
                        field.onChange(value);
                        // Auto-fill code with operator code
                        const selectedOp = operateurs?.find(op => op.id === value);
                        if (selectedOp) {
                          form.setValue("code", selectedOp.code);
                        }
                      }} 
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger data-testid="select-operateur">
                          <SelectValue placeholder="Sélectionner un opérateur..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {operateurs?.map((op) => (
                          <SelectItem key={op.id} value={op.id}>
                            {op.nomOperateur} ({op.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Code d'audit</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Sélectionnez un opérateur..."
                        {...field}
                        disabled
                        className="bg-muted"
                        data-testid="input-code-audit"
                      />
                    </FormControl>
                    <p className="text-xs text-muted-foreground">Le code est automatiquement celui de l'opérateur</p>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="dateAudit"
                render={({ field }) => {
                  const currentDate = field.value instanceof Date ? field.value : new Date();
                  const selectedMonth = currentDate.getMonth();
                  const selectedYear = currentDate.getFullYear();
                  const currentYear = new Date().getFullYear();
                  const years = Array.from({ length: 10 }, (_, i) => currentYear - 2 + i);
                  const months = [
                    "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
                    "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
                  ];
                  
                  return (
                    <FormItem>
                      <FormLabel>Date d'inspection (mois/année) *</FormLabel>
                      <div className="flex gap-2">
                        <Select
                          value={String(selectedMonth)}
                          onValueChange={(value) => {
                            field.onChange(new Date(selectedYear, parseInt(value), 1));
                          }}
                        >
                          <SelectTrigger className="flex-1" data-testid="select-month-inspection">
                            <SelectValue placeholder="Mois" />
                          </SelectTrigger>
                          <SelectContent>
                            {months.map((month, index) => (
                              <SelectItem key={index} value={String(index)}>
                                {month}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Select
                          value={String(selectedYear)}
                          onValueChange={(value) => {
                            field.onChange(new Date(parseInt(value), selectedMonth, 1));
                          }}
                        >
                          <SelectTrigger className="w-24" data-testid="select-year-inspection">
                            <SelectValue placeholder="Année" />
                          </SelectTrigger>
                          <SelectContent>
                            {years.map((year) => (
                              <SelectItem key={year} value={String(year)}>
                                {year}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <p className="text-xs text-muted-foreground">Sélectionnez le mois prévu pour l'inspection</p>
                      <FormMessage />
                    </FormItem>
                  );
                }}
              />

              <div className="grid grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="typeInspection"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Type d'inspection</FormLabel>
                      <Select 
                        onValueChange={field.onChange} 
                        value={field.value || undefined}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-type-inspection">
                            <SelectValue placeholder="Sélectionner..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="Phase initiale">Phase initiale</SelectItem>
                          <SelectItem value="Surveillance">Surveillance</SelectItem>
                          <SelectItem value="Investigation">Investigation</SelectItem>
                          <SelectItem value="Additionnel">Additionnel</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="typeVisite"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Type de visite</FormLabel>
                      <Select 
                        onValueChange={field.onChange} 
                        value={field.value || undefined}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-type-visite">
                            <SelectValue placeholder="Sélectionner..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="A">A</SelectItem>
                          <SelectItem value="NA">NA</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="statutAudit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Statut *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-statut">
                            <SelectValue placeholder="Sélectionner un statut..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="new operator">New Operator</SelectItem>
                          <SelectItem value="variation">Variation</SelectItem>
                          <SelectItem value="phase de surveillance">Phase de surveillance</SelectItem>
                          <SelectItem value="investigation">Investigation</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="sampling"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sampling</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Entrer le sampling..."
                        {...field}
                        value={field.value || ""}
                        data-testid="input-sampling"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="idAuditeurs"
                render={({ field }) => {
                  const [auditeurSearch, setAuditeurSearch] = useState("");
                  const [showAuditeurSuggestions, setShowAuditeurSuggestions] = useState(false);
                  
                  const filteredAuditeurs = auditeurs?.filter(a => {
                    const searchText = `${a.code} ${a.nom} ${a.prenom}`.toLowerCase();
                    const isNotSelected = !(field.value || []).includes(a.id);
                    const isActive = a.statut === "actif";
                    return isActive && isNotSelected && searchText.includes(auditeurSearch.toLowerCase());
                  }) || [];

                  const addAuditeur = (auditeurId: string) => {
                    const currentIds = field.value || [];
                    if (!currentIds.includes(auditeurId)) {
                      const newIds = [...currentIds, auditeurId];
                      field.onChange(newIds);
                    }
                    setAuditeurSearch("");
                    setShowAuditeurSuggestions(false);
                  };

                  const removeAuditeur = (auditeurId: string) => {
                    const currentIds = field.value || [];
                    const newIds = currentIds.filter(id => id !== auditeurId);
                    field.onChange(newIds);
                  };

                  return (
                    <FormItem>
                      <FormLabel>Auditeurs *</FormLabel>
                      <div className="relative">
                        <FormControl>
                          <Input
                            placeholder="Rechercher un auditeur..."
                            value={auditeurSearch}
                            onChange={(e) => {
                              setAuditeurSearch(e.target.value);
                              setShowAuditeurSuggestions(true);
                            }}
                            onFocus={() => setShowAuditeurSuggestions(true)}
                            onBlur={() => setTimeout(() => setShowAuditeurSuggestions(false), 200)}
                            data-testid="input-auditeur-search"
                          />
                        </FormControl>
                        {showAuditeurSuggestions && auditeurSearch && filteredAuditeurs.length > 0 && (
                          <div className="absolute z-50 w-full mt-1 bg-background border rounded-md shadow-lg max-h-40 overflow-y-auto">
                            {filteredAuditeurs.map((auditeur) => (
                              <div
                                key={auditeur.id}
                                className="px-3 py-2 cursor-pointer hover-elevate"
                                onMouseDown={() => addAuditeur(auditeur.id)}
                                data-testid={`suggestion-auditeur-${auditeur.id}`}
                              >
                                <span className="font-mono text-xs text-muted-foreground mr-2">{auditeur.code}</span>
                                {auditeur.prenom} {auditeur.nom}
                              </div>
                            ))}
                          </div>
                        )}
                        {showAuditeurSuggestions && auditeurSearch && filteredAuditeurs.length === 0 && (
                          <div className="absolute z-50 w-full mt-1 bg-background border rounded-md shadow-lg p-3">
                            <p className="text-sm text-muted-foreground">Aucun auditeur trouvé</p>
                          </div>
                        )}
                      </div>
                      {field.value && field.value.length > 0 && (
                        <div className="flex gap-1 flex-wrap mt-2">
                          {field.value.map((id) => {
                            const auditeur = auditeurs?.find((a) => a.id === id);
                            return auditeur ? (
                              <Badge 
                                key={id} 
                                variant="secondary" 
                                className="text-xs font-mono cursor-pointer gap-1"
                                onClick={() => removeAuditeur(id)}
                              >
                                {auditeur.code} - {auditeur.prenom} {auditeur.nom}
                                <X className="w-3 h-3" />
                              </Badge>
                            ) : null;
                          })}
                        </div>
                      )}
                      <FormMessage />
                    </FormItem>
                  );
                }}
              />

              <FormField
                control={form.control}
                name="reviewerUserIds"
                render={({ field }) => {
                  const [reviewerSearch, setReviewerSearch] = useState("");
                  const [showSuggestions, setShowSuggestions] = useState(false);
                  
                  const filteredReviewers = reviewers?.filter(r => {
                    const fullName = `${r.firstName} ${r.lastName}`.toLowerCase();
                    return fullName.includes(reviewerSearch.toLowerCase());
                  }) || [];

                  const selectReviewer = (reviewerId: string) => {
                    field.onChange([reviewerId]);
                    setSelectedReviewerIds([reviewerId]);
                    setReviewerSearch("");
                    setShowSuggestions(false);
                  };

                  const removeReviewer = () => {
                    field.onChange([]);
                    setSelectedReviewerIds([]);
                  };

                  const selectedReviewer = field.value?.[0] ? reviewers?.find(r => r.id === field.value?.[0]) : null;

                  return (
                    <FormItem>
                      <FormLabel>Reviewer *</FormLabel>
                      {selectedReviewer ? (
                        <div className="flex items-center gap-2">
                          <Badge 
                            variant="outline" 
                            className="text-xs cursor-pointer gap-1 py-1.5"
                            onClick={removeReviewer}
                          >
                            {selectedReviewer.firstName} {selectedReviewer.lastName}
                            <X className="w-3 h-3" />
                          </Badge>
                        </div>
                      ) : (
                        <div className="relative">
                          <FormControl>
                            <Input
                              placeholder="Rechercher un reviewer..."
                              value={reviewerSearch}
                              onChange={(e) => {
                                setReviewerSearch(e.target.value);
                                setShowSuggestions(true);
                              }}
                              onFocus={() => setShowSuggestions(true)}
                              onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                              data-testid="input-reviewer-search"
                            />
                          </FormControl>
                          {showSuggestions && reviewerSearch && filteredReviewers.length > 0 && (
                            <div className="absolute z-50 w-full mt-1 bg-background border rounded-md shadow-lg max-h-40 overflow-y-auto">
                              {filteredReviewers.map((reviewer) => (
                                <div
                                  key={reviewer.id}
                                  className="px-3 py-2 cursor-pointer hover-elevate"
                                  onMouseDown={() => selectReviewer(reviewer.id)}
                                  data-testid={`suggestion-reviewer-${reviewer.id}`}
                                >
                                  {reviewer.firstName} {reviewer.lastName}
                                </div>
                              ))}
                            </div>
                          )}
                          {showSuggestions && reviewerSearch && filteredReviewers.length === 0 && (
                            <div className="absolute z-50 w-full mt-1 bg-background border rounded-md shadow-lg p-3">
                              <p className="text-sm text-muted-foreground">Aucun reviewer trouvé</p>
                            </div>
                          )}
                        </div>
                      )}
                      <FormMessage />
                    </FormItem>
                  );
                }}
              />

              <div className="border-t pt-4 mt-4">
                <h4 className="text-sm font-medium mb-3">Échantillons</h4>
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="nombreEchantillons"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nombre d'échantillons</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="Ex: 5"
                            {...field}
                            value={field.value ?? ""}
                            onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : null)}
                            data-testid="input-nombre-echantillons"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="laboratoire"
                    render={({ field }) => (
                      <FormItem className="col-span-2">
                        <FormLabel>Laboratoire</FormLabel>
                        <Select 
                          onValueChange={field.onChange} 
                          value={field.value || undefined}
                        >
                          <FormControl>
                            <SelectTrigger data-testid="select-laboratoire">
                              <SelectValue placeholder="Sélectionner un laboratoire..." />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {laboratoires?.filter(lab => lab.statut === "actif").length === 0 ? (
                              <div className="py-2 px-3 text-sm text-muted-foreground">Aucun laboratoire disponible</div>
                            ) : (
                              laboratoires?.filter(lab => lab.statut === "actif").map(lab => (
                                <SelectItem key={lab.id} value={lab.nom}>{lab.nom}</SelectItem>
                              ))
                            )}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              <FormField
                control={form.control}
                name="imageUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>URL de l'image</FormLabel>
                    <FormControl>
                      <div className="space-y-2">
                        <Input
                          placeholder="https://exemple.com/image.jpg"
                          {...field}
                          value={field.value || ""}
                          data-testid="input-image-url"
                        />
                        {field.value && (
                          <div className="relative aspect-video w-full max-w-md rounded-md border overflow-hidden">
                            <img 
                              src={field.value} 
                              alt="Aperçu" 
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display = 'none';
                              }}
                            />
                          </div>
                        )}
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setIsDialogOpen(false);
                    form.reset();
                    setAuditeurCodesInput("");
                  }}
                  data-testid="button-cancel-audit"
                >
                  Annuler
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending}
                  data-testid="button-submit-audit"
                >
                  <CalendarIcon className="w-4 h-4 mr-2" />
                  Créer l'audit
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!selectedAuditId} onOpenChange={() => {
        setSelectedAuditId(null);
        setIsEditingAudit(false);
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" data-testid="dialog-audit-details">
          <DialogHeader>
            <DialogTitle>{isEditingAudit ? "Modifier l'audit" : "Détails de l'audit"}</DialogTitle>
            <DialogDescription>
              {isEditingAudit ? "Modifiez les informations de l'audit" : "Informations complètes, photos et observations"}
            </DialogDescription>
          </DialogHeader>
          
          {isLoadingDetails ? (
            <div className="space-y-3" data-testid="loading-audit-details">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : isErrorDetails ? (
            <div className="text-center py-8 text-destructive" data-testid="error-audit-details">
              <p>Erreur lors du chargement des détails de l'audit</p>
            </div>
          ) : auditDetails && isEditingAudit ? (
            <Form {...editForm}>
              <form onSubmit={editForm.handleSubmit(handleEditSubmit)} className="space-y-4 max-h-[65vh] overflow-y-auto px-1" data-testid="form-edit-audit">
                {/* Le formulaire d'édition - identique au formulaire de création */}
                <FormField
                  control={editForm.control}
                  name="code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Code d'audit</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Code de l'opérateur"
                          {...field}
                          disabled
                          className="bg-muted"
                          data-testid="input-edit-code-audit"
                        />
                      </FormControl>
                      <p className="text-xs text-muted-foreground">Le code est celui de l'opérateur</p>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={editForm.control}
                  name="idOperateur"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Opérateur *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-edit-operateur">
                            <SelectValue placeholder="Sélectionner un opérateur" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {operateurs?.map((op) => (
                            <SelectItem key={op.id} value={op.id}>
                              {op.nomOperateur}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={editForm.control}
                  name="dateAudit"
                  render={({ field }) => {
                    const dateValue = field.value ? new Date(field.value) : new Date();
                    const selectedMonth = dateValue.getMonth();
                    const selectedYear = dateValue.getFullYear();
                    const currentYear = new Date().getFullYear();
                    const years = Array.from({ length: 10 }, (_, i) => currentYear - 2 + i);
                    const months = [
                      "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
                      "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
                    ];
                    
                    return (
                      <FormItem>
                        <FormLabel>Date d'inspection (mois/année) *</FormLabel>
                        <div className="flex gap-2">
                          <Select
                            value={String(selectedMonth)}
                            onValueChange={(value) => {
                              field.onChange(new Date(selectedYear, parseInt(value), 1).toISOString());
                            }}
                          >
                            <SelectTrigger className="flex-1" data-testid="select-edit-month-audit">
                              <SelectValue placeholder="Mois" />
                            </SelectTrigger>
                            <SelectContent>
                              {months.map((month, index) => (
                                <SelectItem key={index} value={String(index)}>
                                  {month}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Select
                            value={String(selectedYear)}
                            onValueChange={(value) => {
                              field.onChange(new Date(parseInt(value), selectedMonth, 1).toISOString());
                            }}
                          >
                            <SelectTrigger className="w-24" data-testid="select-edit-year-audit">
                              <SelectValue placeholder="Année" />
                            </SelectTrigger>
                            <SelectContent>
                              {years.map((year) => (
                                <SelectItem key={year} value={String(year)}>
                                  {year}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <p className="text-xs text-muted-foreground">Sélectionnez le mois prévu pour l'inspection</p>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />

                <div className="grid grid-cols-3 gap-4">
                  <FormField
                    control={editForm.control}
                    name="typeInspection"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Type d'inspection</FormLabel>
                        <Select onValueChange={(value) => field.onChange(value || null)} value={field.value || ""}>
                          <FormControl>
                            <SelectTrigger data-testid="select-edit-type-inspection">
                              <SelectValue placeholder="Sélectionner" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Phase initiale">Phase initiale</SelectItem>
                            <SelectItem value="Surveillance">Surveillance</SelectItem>
                            <SelectItem value="Investigation">Investigation</SelectItem>
                            <SelectItem value="Additionnel">Additionnel</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={editForm.control}
                    name="typeVisite"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Type de visite</FormLabel>
                        <Select onValueChange={(value) => field.onChange(value || null)} value={field.value || ""}>
                          <FormControl>
                            <SelectTrigger data-testid="select-edit-type-visite">
                              <SelectValue placeholder="Sélectionner" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="A">A</SelectItem>
                            <SelectItem value="NA">NA</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={editForm.control}
                    name="statutAudit"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Statut *</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-edit-statut">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="new operator">New Operator</SelectItem>
                            <SelectItem value="variation">Variation</SelectItem>
                            <SelectItem value="phase de surveillance">Phase de surveillance</SelectItem>
                            <SelectItem value="investigation">Investigation</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={editForm.control}
                  name="sampling"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sampling</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Entrer le sampling..."
                          {...field}
                          value={field.value || ""}
                          data-testid="input-edit-sampling"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={editForm.control}
                  name="idAuditeurs"
                  render={({ field }) => {
                    const [editAuditeurSearch, setEditAuditeurSearch] = useState("");
                    const [editShowAuditeurSuggestions, setEditShowAuditeurSuggestions] = useState(false);
                    
                    const filteredAuditeurs = auditeurs?.filter(a => {
                      const searchText = `${a.code} ${a.nom} ${a.prenom}`.toLowerCase();
                      const isNotSelected = !(field.value || []).includes(a.id);
                      const isActive = a.statut === "actif";
                      return isActive && isNotSelected && searchText.includes(editAuditeurSearch.toLowerCase());
                    }) || [];

                    const addAuditeur = (auditeurId: string) => {
                      const currentIds = field.value || [];
                      if (!currentIds.includes(auditeurId)) {
                        const newIds = [...currentIds, auditeurId];
                        field.onChange(newIds);
                      }
                      setEditAuditeurSearch("");
                      setEditShowAuditeurSuggestions(false);
                    };

                    const removeAuditeur = (auditeurId: string) => {
                      const currentIds = field.value || [];
                      const newIds = currentIds.filter(id => id !== auditeurId);
                      field.onChange(newIds);
                    };

                    return (
                      <FormItem>
                        <FormLabel>Auditeurs *</FormLabel>
                        <div className="relative">
                          <FormControl>
                            <Input
                              placeholder="Rechercher un auditeur..."
                              value={editAuditeurSearch}
                              onChange={(e) => {
                                setEditAuditeurSearch(e.target.value);
                                setEditShowAuditeurSuggestions(true);
                              }}
                              onFocus={() => setEditShowAuditeurSuggestions(true)}
                              onBlur={() => setTimeout(() => setEditShowAuditeurSuggestions(false), 200)}
                              data-testid="input-edit-auditeur-search"
                            />
                          </FormControl>
                          {editShowAuditeurSuggestions && editAuditeurSearch && filteredAuditeurs.length > 0 && (
                            <div className="absolute z-50 w-full mt-1 bg-background border rounded-md shadow-lg max-h-40 overflow-y-auto">
                              {filteredAuditeurs.map((auditeur) => (
                                <div
                                  key={auditeur.id}
                                  className="px-3 py-2 cursor-pointer hover-elevate"
                                  onMouseDown={() => addAuditeur(auditeur.id)}
                                  data-testid={`suggestion-edit-auditeur-${auditeur.id}`}
                                >
                                  <span className="font-mono text-xs text-muted-foreground mr-2">{auditeur.code}</span>
                                  {auditeur.prenom} {auditeur.nom}
                                </div>
                              ))}
                            </div>
                          )}
                          {editShowAuditeurSuggestions && editAuditeurSearch && filteredAuditeurs.length === 0 && (
                            <div className="absolute z-50 w-full mt-1 bg-background border rounded-md shadow-lg p-3">
                              <p className="text-sm text-muted-foreground">Aucun auditeur trouvé</p>
                            </div>
                          )}
                        </div>
                        {Array.isArray(field.value) && field.value.length > 0 && (
                          <div className="flex gap-1 flex-wrap mt-2">
                            {field.value.map((id) => {
                              const auditeur = auditeurs?.find((a) => a.id === id);
                              return auditeur ? (
                                <Badge 
                                  key={id} 
                                  variant="secondary" 
                                  className="text-xs font-mono cursor-pointer gap-1"
                                  onClick={() => removeAuditeur(id)}
                                >
                                  {auditeur.code} - {auditeur.prenom} {auditeur.nom}
                                  <X className="w-3 h-3" />
                                </Badge>
                              ) : null;
                            })}
                          </div>
                        )}
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />

                <FormField
                  control={editForm.control}
                  name="reviewerUserIds"
                  render={({ field }) => {
                    const [editReviewerSearch, setEditReviewerSearch] = useState("");
                    const [editShowSuggestions, setEditShowSuggestions] = useState(false);
                    
                    const filteredReviewers = reviewers?.filter(r => {
                      const fullName = `${r.firstName} ${r.lastName}`.toLowerCase();
                      return fullName.includes(editReviewerSearch.toLowerCase());
                    }) || [];

                    const selectReviewer = (reviewerId: string) => {
                      field.onChange([reviewerId]);
                      setEditSelectedReviewerIds([reviewerId]);
                      setEditReviewerSearch("");
                      setEditShowSuggestions(false);
                    };

                    const removeReviewer = () => {
                      field.onChange([]);
                      setEditSelectedReviewerIds([]);
                    };

                    const selectedReviewer = field.value?.[0] ? reviewers?.find(r => r.id === field.value?.[0]) : null;

                    return (
                      <FormItem>
                        <FormLabel>Reviewer *</FormLabel>
                        {selectedReviewer ? (
                          <div className="flex items-center gap-2">
                            <Badge 
                              variant="outline" 
                              className="text-xs cursor-pointer gap-1 py-1.5"
                              onClick={removeReviewer}
                            >
                              {selectedReviewer.firstName} {selectedReviewer.lastName}
                              <X className="w-3 h-3" />
                            </Badge>
                          </div>
                        ) : (
                          <div className="relative">
                            <FormControl>
                              <Input
                                placeholder="Rechercher un reviewer..."
                                value={editReviewerSearch}
                                onChange={(e) => {
                                  setEditReviewerSearch(e.target.value);
                                  setEditShowSuggestions(true);
                                }}
                                onFocus={() => setEditShowSuggestions(true)}
                                onBlur={() => setTimeout(() => setEditShowSuggestions(false), 200)}
                                data-testid="input-edit-reviewer-search"
                              />
                            </FormControl>
                            {editShowSuggestions && editReviewerSearch && filteredReviewers.length > 0 && (
                              <div className="absolute z-50 w-full mt-1 bg-background border rounded-md shadow-lg max-h-40 overflow-y-auto">
                                {filteredReviewers.map((reviewer) => (
                                  <div
                                    key={reviewer.id}
                                    className="px-3 py-2 cursor-pointer hover-elevate"
                                    onMouseDown={() => selectReviewer(reviewer.id)}
                                    data-testid={`suggestion-edit-reviewer-${reviewer.id}`}
                                  >
                                    {reviewer.firstName} {reviewer.lastName}
                                  </div>
                                ))}
                              </div>
                            )}
                            {editShowSuggestions && editReviewerSearch && filteredReviewers.length === 0 && (
                              <div className="absolute z-50 w-full mt-1 bg-background border rounded-md shadow-lg p-3">
                                <p className="text-sm text-muted-foreground">Aucun reviewer trouvé</p>
                              </div>
                            )}
                          </div>
                        )}
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />

                <div className="border-t pt-4 mt-4">
                  <h4 className="text-sm font-medium mb-3">Échantillons</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={editForm.control}
                      name="nombreEchantillons"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Nombre d'échantillons</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              placeholder="Ex: 5"
                              {...field}
                              value={field.value ?? ""}
                              onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : null)}
                              data-testid="input-edit-nombre-echantillons"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={editForm.control}
                      name="laboratoire"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Laboratoire</FormLabel>
                          <Select 
                            onValueChange={field.onChange} 
                            value={field.value || undefined}
                          >
                            <FormControl>
                              <SelectTrigger data-testid="select-edit-laboratoire">
                                <SelectValue placeholder="Sélectionner..." />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {laboratoires?.filter(lab => lab.statut === "actif").length === 0 ? (
                                <div className="py-2 px-3 text-sm text-muted-foreground">Aucun laboratoire disponible</div>
                              ) : (
                                laboratoires?.filter(lab => lab.statut === "actif").map(lab => (
                                  <SelectItem key={lab.id} value={lab.nom}>{lab.nom}</SelectItem>
                                ))
                              )}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <FormField
                  control={editForm.control}
                  name="imageUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>URL de l'image</FormLabel>
                      <FormControl>
                        <div className="space-y-2">
                          <Input
                            placeholder="https://exemple.com/image.jpg"
                            {...field}
                            value={field.value || ""}
                            data-testid="input-edit-image-url"
                          />
                          {field.value && (
                            <div className="relative aspect-video w-full max-w-md rounded-md border overflow-hidden">
                              <img 
                                src={field.value} 
                                alt="Aperçu" 
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).style.display = 'none';
                                }}
                              />
                            </div>
                          )}
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <DialogFooter>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setIsEditingAudit(false);
                      editForm.reset();
                      setEditAuditeurCodesInput("");
                    }}
                    data-testid="button-cancel-edit-audit"
                  >
                    Annuler
                  </Button>
                  <Button
                    type="submit"
                    disabled={updateAuditMutation.isPending}
                    data-testid="button-submit-edit-audit"
                  >
                    Enregistrer
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          ) : auditDetails ? (
            <div className="space-y-6" data-testid="content-audit-details-wrapper">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Code de l'audit */}
                {auditDetails.code && (
                  <div className="space-y-2">
                    <h3 className="font-semibold">Code Audit</h3>
                    <p className="text-sm font-mono font-semibold text-primary" data-testid="text-audit-code">
                      {auditDetails.code}
                    </p>
                  </div>
                )}

                {/* Date */}
                <div className="space-y-2">
                  <h3 className="font-semibold flex items-center gap-2">
                    <CalendarIcon className="w-4 h-4" />
                    Date d'inspection
                  </h3>
                  <p className="text-sm text-muted-foreground" data-testid="text-audit-date">
                    {format(new Date(auditDetails.dateAudit), "dd/MM/yyyy à HH:mm", { locale: fr })}
                  </p>
                </div>

                {/* Date d'exécution */}
                {auditDetails.dateExecution && (
                  <div className="space-y-2">
                    <h3 className="font-semibold flex items-center gap-2">
                      <CalendarIcon className="w-4 h-4" />
                      Date d'exécution
                    </h3>
                    <p className="text-sm text-muted-foreground" data-testid="text-audit-date-execution">
                      {format(new Date(auditDetails.dateExecution), "dd/MM/yyyy à HH:mm", { locale: fr })}
                    </p>
                  </div>
                )}
                
                {/* Statut */}
                <div className="space-y-2">
                  <h3 className="font-semibold">Statut</h3>
                  <div data-testid="badge-audit-status">{getStatusBadge(auditDetails.statutAudit)}</div>
                </div>

                {/* Type d'inspection */}
                {auditDetails.typeInspection && (
                  <div className="space-y-2">
                    <h3 className="font-semibold">Type d'inspection</h3>
                    <p className="text-sm text-muted-foreground" data-testid="text-audit-type-inspection">
                      {auditDetails.typeInspection}
                    </p>
                  </div>
                )}

                {/* Type de visite */}
                {auditDetails.typeVisite && (
                  <div className="space-y-2">
                    <h3 className="font-semibold">Type de visite</h3>
                    <p className="text-sm text-muted-foreground" data-testid="text-audit-type-visite">
                      {auditDetails.typeVisite}
                    </p>
                  </div>
                )}

              </div>

              {/* Section Échantillons prévus - Données saisies par l'admin */}
              {(auditDetails.nombreEchantillons || auditDetails.laboratoire || auditDetails.sampling) && (
                <div className="space-y-3 p-4 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900">
                  <h3 className="font-semibold text-base flex items-center gap-2">
                    <FlaskConical className="w-4 h-4" />
                    Échantillons prévus (saisis à la création)
                  </h3>
                  <div className="grid gap-4 md:grid-cols-3">
                    {auditDetails.nombreEchantillons && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Nombre d'échantillons</p>
                        <p className="text-sm font-medium" data-testid="text-audit-nombre-echantillons">
                          {auditDetails.nombreEchantillons}
                        </p>
                      </div>
                    )}
                    {auditDetails.laboratoire && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Laboratoire</p>
                        <p className="text-sm font-medium" data-testid="text-audit-laboratoire">
                          {auditDetails.laboratoire}
                        </p>
                      </div>
                    )}
                    {auditDetails.sampling && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Sampling</p>
                        <p className="text-sm font-medium" data-testid="text-audit-sampling">
                          {auditDetails.sampling}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Section Échantillonnage - Données soumises par l'auditeur */}
              {(auditDetails.echantillonnage || auditDetails.produit || 
                auditDetails.substanceRecherche || auditDetails.multiresidue || 
                auditDetails.dateEchantillonnage || auditDetails.typeEchantillon) && (
                <div className="space-y-3 p-4 rounded-lg bg-muted/50">
                  <h3 className="font-semibold text-base flex items-center gap-2">
                    <FlaskConical className="w-4 h-4" />
                    Données d'échantillonnage (soumises par l'auditeur)
                  </h3>
                  <div className="grid gap-4 md:grid-cols-2">
                    {auditDetails.echantillonnage && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Échantillon</p>
                        <p className="text-sm font-medium" data-testid="text-audit-echantillonnage">
                          {auditDetails.echantillonnage}
                        </p>
                      </div>
                    )}
                    {auditDetails.produit && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Produit</p>
                        <p className="text-sm font-medium" data-testid="text-audit-produit">
                          {auditDetails.produit}
                        </p>
                      </div>
                    )}
                    {auditDetails.substanceRecherche && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Substance à rechercher</p>
                        <p className="text-sm font-medium" data-testid="text-audit-substance">
                          {auditDetails.substanceRecherche}
                        </p>
                      </div>
                    )}
                    {auditDetails.multiresidue && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Multirésidu</p>
                        <Badge variant={auditDetails.multiresidue === "oui" ? "default" : "secondary"} data-testid="badge-audit-multiresidue">
                          {auditDetails.multiresidue === "oui" ? "Oui" : "Non"}
                        </Badge>
                      </div>
                    )}
                    {auditDetails.dateEchantillonnage && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Date d'échantillonnage</p>
                        <p className="text-sm font-medium" data-testid="text-audit-date-echantillonnage">
                          {format(new Date(auditDetails.dateEchantillonnage), "dd/MM/yyyy", { locale: fr })}
                        </p>
                      </div>
                    )}
                    {auditDetails.typeEchantillon && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Type d'échantillon</p>
                        <Badge variant="outline" data-testid="badge-audit-type-echantillon">
                          {auditDetails.typeEchantillon === "ppca" ? "PPCA" : "Auditeur"}
                        </Badge>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Section Déclaration d'audit - Informations soumises par l'auditeur */}
              {auditDetails.review && (
                <div className="space-y-3 p-4 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-900">
                  <h3 className="font-semibold text-base flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    Déclaration d'audit (soumis par l'auditeur)
                  </h3>
                  <div className="grid gap-4 md:grid-cols-2">
                    {auditDetails.review.typeObservation && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Type d'observation</p>
                        <Badge variant="outline" data-testid="badge-type-observation">
                          {translateTypeObservation(auditDetails.review.typeObservation)}
                        </Badge>
                      </div>
                    )}
                    {auditDetails.review.rapportDeclare && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Rapport déclaré</p>
                        <Badge 
                          variant={auditDetails.review.rapportDeclare === "oui" ? "default" : "secondary"}
                          className={auditDetails.review.rapportDeclare === "oui" 
                            ? "bg-green-600 hover:bg-green-700 text-white" 
                            : ""}
                          data-testid="badge-rapport-declare"
                        >
                          {auditDetails.review.rapportDeclare === "oui" ? "Oui" : "Non"}
                        </Badge>
                      </div>
                    )}
                    {auditDetails.review.dateLimiteDeclarationRapport && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Date limite de déclaration</p>
                        <p className="text-sm font-medium" data-testid="text-date-limite">
                          {format(new Date(auditDetails.review.dateLimiteDeclarationRapport), "dd/MM/yyyy", { locale: fr })}
                        </p>
                      </div>
                    )}
                    {auditDetails.review.dateDeclarationRapport && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Date de déclaration</p>
                        <p className="text-sm font-medium" data-testid="text-date-declaration">
                          {format(new Date(auditDetails.review.dateDeclarationRapport), "dd/MM/yyyy à HH:mm", { locale: fr })}
                        </p>
                      </div>
                    )}
                    {auditDetails.review.statutDelaiAuditeur && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Statut délai auditeur</p>
                        <Badge 
                          className={
                            auditDetails.review.statutDelaiAuditeur === "a_temps" 
                              ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                              : auditDetails.review.statutDelaiAuditeur === "hors_delai"
                              ? "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
                              : "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
                          }
                          data-testid="badge-statut-delai-auditeur"
                        >
                          {auditDetails.review.statutDelaiAuditeur === "a_temps" ? "À temps" 
                            : auditDetails.review.statutDelaiAuditeur === "hors_delai" ? "Hors délai" 
                            : "En cours"}
                        </Badge>
                      </div>
                    )}
                  </div>
                  {auditDetails.review.noteObservation && (
                    <div className="mt-3 pt-3 border-t border-green-200 dark:border-green-800">
                      <p className="text-xs text-muted-foreground mb-1">Note explicative</p>
                      <p className="text-sm bg-white dark:bg-gray-900 p-3 rounded border" data-testid="text-note-observation">
                        {auditDetails.review.noteObservation}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                {/* Auditeurs */}
                <div className="space-y-2 md:col-span-2">
                  <h3 className="font-semibold">Auditeur{(auditDetails.auditeurs?.length ?? 0) > 1 ? 's' : ''}</h3>
                  <div className="flex flex-wrap gap-2" data-testid="text-audit-auditeurs">
                    {auditDetails.auditeurs && auditDetails.auditeurs.length > 0 ? (
                      auditDetails.auditeurs.map((aud: any) => (
                        <Badge key={aud.id} variant="secondary" className="text-sm">
                          {aud.code} - {aud.prenom} {aud.nom}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-sm text-muted-foreground/50">Aucun auditeur assigné</span>
                    )}
                  </div>
                </div>

                {/* Opérateur - Détails complets */}
                {auditDetails.operateur && (
                  <div className="space-y-3 md:col-span-2">
                    <h3 className="font-semibold text-base">Opérateur</h3>
                    <div className="grid gap-4 md:grid-cols-3 p-4 rounded-lg bg-muted/50">
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Nom</p>
                        <p className="text-sm font-medium" data-testid="text-audit-operateur">
                          {auditDetails.operateur.nomOperateur}
                        </p>
                      </div>
                      {auditDetails.operateur.riskLevel && (
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">Niveau de risque</p>
                          <Badge variant="outline" data-testid="badge-audit-risk">
                            {translateRiskLevel(auditDetails.operateur.riskLevel)}
                          </Badge>
                        </div>
                      )}
                      {auditDetails.operateur.certificateProgramme && (
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">Programme de certification</p>
                          <p className="text-sm" data-testid="text-audit-certificate">
                            {auditDetails.operateur.certificateProgramme}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Type d'audit */}
                {auditDetails.typeAudit && (
                  <div className="space-y-2">
                    <h3 className="font-semibold">Type d'audit</h3>
                    <p className="text-sm text-muted-foreground" data-testid="text-audit-type">
                      {auditDetails.typeAudit.typeAudit}
                    </p>
                  </div>
                )}

                {/* Site */}
                {auditDetails.site && (
                  <div className="space-y-2">
                    <h3 className="font-semibold flex items-center gap-2">
                      <MapPin className="w-4 h-4" />
                      Site
                    </h3>
                    <p className="text-sm text-muted-foreground" data-testid="text-audit-site">
                      {auditDetails.site.nomSite}
                    </p>
                    <p className="text-xs text-muted-foreground" data-testid="text-audit-site-coords">
                      {auditDetails.site.latitude}, {auditDetails.site.longitude}
                    </p>
                  </div>
                )}

                {/* Position de démarrage */}
                {auditDetails.latitude && auditDetails.longitude && (
                  <div className="space-y-2">
                    <h3 className="font-semibold flex items-center gap-2">
                      <MapPin className="w-4 h-4" />
                      Position de démarrage
                    </h3>
                    <p className="text-xs text-muted-foreground" data-testid="text-audit-start-coords">
                      {auditDetails.latitude}, {auditDetails.longitude}
                    </p>
                  </div>
                )}
              </div>

              {auditDetails.observations && (
                <div className="space-y-2">
                  <h3 className="font-semibold flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    Observations
                  </h3>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap" data-testid="text-audit-observations">
                    {auditDetails.observations}
                  </p>
                </div>
              )}

              {auditDetails.photos.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-semibold flex items-center gap-2">
                    <ImageIcon className="w-4 h-4" />
                    Photos ({auditDetails.photos.length})
                  </h3>
                  <div className="grid grid-cols-2 gap-4" data-testid="grid-audit-photos">
                    {auditDetails.photos.map((photo) => (
                      <Card key={photo.id} className="overflow-hidden" data-testid={`card-photo-${photo.id}`}>
                        <CardContent className="p-3 space-y-2">
                          <div className="flex items-center gap-3">
                            <div className="p-2 bg-blue-50 dark:bg-blue-950 rounded-lg">
                              <ImageIcon className="w-5 h-5 text-blue-600" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">
                                {photo.description || "Photo d'audit"}
                              </p>
                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <MapPin className="w-3 h-3" />
                                <span>{photo.latitude}, {photo.longitude}</span>
                              </div>
                            </div>
                            <a
                              href={photo.lienPhoto}
                              download
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 hover:bg-muted rounded-lg transition-colors"
                              data-testid={`button-download-photo-${photo.id}`}
                            >
                              <Download className="w-5 h-5 text-blue-600" />
                            </a>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(photo.dateHeure), "dd/MM/yyyy à HH:mm", { locale: fr })}
                          </p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {auditDetails.photos.length === 0 && (
                <div className="text-center py-8 text-muted-foreground" data-testid="empty-audit-photos">
                  <ImageIcon className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p>Aucune photo pour cet audit</p>
                </div>
              )}

              <DialogFooter className="mt-6">
                <Button
                  onClick={() => setSelectedAuditId(null)}
                  variant="ghost"
                  data-testid="button-close-audit-details"
                >
                  Fermer
                </Button>
                <Button
                  onClick={handleEditAudit}
                  data-testid="button-edit-audit"
                >
                  Modifier
                </Button>
              </DialogFooter>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
