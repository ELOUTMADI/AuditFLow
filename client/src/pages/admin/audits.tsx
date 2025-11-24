import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Search, Calendar as CalendarIcon, MapPin, FileText, Image as ImageIcon, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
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
import type { Audit, InsertAudit, CreateAuditWithAuditeurs, UpdateAuditWithAuditeurs, Auditeur, SiteAudit, TypeAudit, PhotoAudit, Operateur } from "@shared/schema";
import { useForm } from "react-hook-form";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createAuditWithAuditeursSchema, updateAuditWithAuditeursSchema } from "@shared/schema";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

type AuditWithDetails = Audit & {
  nomSite?: string;
  nomTypeAudit?: string;
  operateur?: Operateur;
  auditeurs?: Auditeur[];
};

type AuditDetails = Audit & {
  photos: PhotoAudit[];
  site?: SiteAudit | null;
  typeAudit?: TypeAudit | null;
  auditeurs?: Auditeur[];
  operateur?: Operateur | null;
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
      laboratoire: null,
      typeInspection: null,
      typeVisite: null,
      statutAudit: "Planifié",
      idAuditeurs: [],
      dateAudit: new Date(),
      observations: null,
    },
  });

  const editForm = useForm<UpdateAuditWithAuditeurs>({
    resolver: zodResolver(updateAuditWithAuditeursSchema),
    defaultValues: {
      code: "",
      idOperateur: "",
      echantillonnage: null,
      laboratoire: null,
      typeInspection: null,
      typeVisite: null,
      statutAudit: "Planifié",
      idAuditeurs: [],
      dateAudit: new Date(),
      observations: null,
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
    };
    updateAuditMutation.mutate(payload);
  };

  const handleEditAudit = () => {
    if (!auditDetails) return;
    editForm.reset({
      code: auditDetails.code,
      idOperateur: auditDetails.idOperateur,
      idSiteAudit: auditDetails.idSiteAudit || undefined,
      idTypeAudit: auditDetails.idTypeAudit || undefined,
      echantillonnage: auditDetails.echantillonnage || undefined,
      laboratoire: auditDetails.laboratoire || undefined,
      typeInspection: auditDetails.typeInspection || undefined,
      typeVisite: auditDetails.typeVisite || undefined,
      statutAudit: auditDetails.statutAudit,
      idAuditeurs: auditDetails.auditeurs?.map(a => a.id) || [],
      dateAudit: auditDetails.dateAudit,
      observations: auditDetails.observations || undefined,
    });
    setIsEditingAudit(true);
  };

  const filteredAudits = audits?.filter((a) => {
    const matchesSearch = searchTerm === "" || 
      a.code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.operateur?.nomOperateur?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.auditeurs?.some(aud => 
        `${aud.prenom} ${aud.nom}`.toLowerCase().includes(searchTerm.toLowerCase())
      );
    
    const matchesOperateur = filterOperateur === "all" || !filterOperateur || a.operateur?.nomOperateur === filterOperateur;
    const matchesRisk = filterRisk === "all" || !filterRisk || a.operateur?.riskLevel === filterRisk;
    const matchesTypeInspection = filterTypeInspection === "all" || !filterTypeInspection || a.typeInspection === filterTypeInspection;
    const matchesCertificate = filterCertificate === "all" || !filterCertificate || a.operateur?.certificateProgramme === filterCertificate;
    
    return matchesSearch && matchesOperateur && matchesRisk && matchesTypeInspection && matchesCertificate;
  });

  const getStatusBadge = (statut: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      planifie: { label: "Planifié", className: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
      en_cours: { label: "En cours", className: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200" },
      realise: { label: "Réalisé", className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" },
      valide: { label: "Validé", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200" },
      annule: { label: "Annulé", className: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200" },
      replanifie: { label: "Replanifié", className: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200" },
      incomplet: { label: "Incomplet", className: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200" },
    };
    const variant = variants[statut] || variants.planifie;
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold mb-2">Audits</h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            Créez et gérez les audits assignés aux auditeurs
          </p>
        </div>
        <Button
          onClick={() => {
            form.reset();
            setIsDialogOpen(true);
          }}
          data-testid="button-create-audit"
          className="w-full sm:w-auto"
        >
          <Plus className="w-4 h-4 mr-2" />
          Nouvel Audit
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="space-y-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher par code, opérateur ou auditeur..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
                data-testid="input-search-audit"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <Select value={filterOperateur} onValueChange={setFilterOperateur}>
                <SelectTrigger data-testid="filter-operateur">
                  <SelectValue placeholder="Tous les opérateurs" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les opérateurs</SelectItem>
                  {Array.from(new Set(audits?.map(a => a.operateur?.nomOperateur).filter(Boolean))).map((op) => (
                    <SelectItem key={op} value={op!}>{op}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filterRisk} onValueChange={setFilterRisk}>
                <SelectTrigger data-testid="filter-risk">
                  <SelectValue placeholder="Tous les niveaux de risque" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les niveaux</SelectItem>
                  {Array.from(new Set(audits?.map(a => a.operateur?.riskLevel).filter(Boolean))).map((risk) => (
                    <SelectItem key={risk} value={risk!}>{risk}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filterTypeInspection} onValueChange={setFilterTypeInspection}>
                <SelectTrigger data-testid="filter-type-inspection">
                  <SelectValue placeholder="Tous les types d'inspection" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les types</SelectItem>
                  <SelectItem value="A">A</SelectItem>
                  <SelectItem value="NA">NA</SelectItem>
                  <SelectItem value="AD">AD</SelectItem>
                </SelectContent>
              </Select>

              <Select value={filterCertificate} onValueChange={setFilterCertificate}>
                <SelectTrigger data-testid="filter-certificate">
                  <SelectValue placeholder="Tous les certificats" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les certificats</SelectItem>
                  {Array.from(new Set(audits?.map(a => a.operateur?.certificateProgramme).filter(Boolean))).map((cert) => (
                    <SelectItem key={cert} value={cert!}>{cert}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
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
                    <TableHead>Risk</TableHead>
                    <TableHead>Type Inspection</TableHead>
                    <TableHead>Date Inspection</TableHead>
                    <TableHead>Date d'exécution</TableHead>
                    <TableHead>Certificate Programme</TableHead>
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
                          <Badge variant="outline">{audit.operateur.riskLevel}</Badge>
                        ) : "-"}
                      </TableCell>
                      <TableCell>
                        {audit.typeInspection || "-"}
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {format(new Date(audit.dateAudit), "dd/MM/yyyy", { locale: fr })}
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
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Code d'audit *</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Ex: AUD-2025-001"
                        {...field}
                        data-testid="input-code-audit"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="idOperateur"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Opérateur *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-operateur">
                          <SelectValue placeholder="Sélectionner un opérateur..." />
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
                control={form.control}
                name="echantillonnage"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Échantillonnage</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Détails de l'échantillonnage..."
                        {...field}
                        value={field.value || ""}
                        data-testid="input-echantillonnage"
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
                  <FormItem>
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
                        <SelectItem value="AGQ Maroc">AGQ Maroc</SelectItem>
                        <SelectItem value="LC2A">LC2A</SelectItem>
                        <SelectItem value="CLIC LAB">CLIC LAB</SelectItem>
                        <SelectItem value="AGQ Maroc - LC2A - CLIC LAB">AGQ Maroc - LC2A - CLIC LAB</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="dateAudit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date d'inspection *</FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        {...field}
                        value={field.value instanceof Date ? field.value.toISOString().slice(0, 10) : ""}
                        onChange={(e) => field.onChange(new Date(e.target.value))}
                        data-testid="input-date-inspection"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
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
                          <SelectItem value="Planifié">Planifié</SelectItem>
                          <SelectItem value="En cours">En cours</SelectItem>
                          <SelectItem value="Réalisé">Réalisé</SelectItem>
                          <SelectItem value="Validé">Validé</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="idAuditeurs"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Auditeurs * (Sélection Multiple)</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            role="combobox"
                            className="w-full justify-between font-normal"
                            data-testid="button-select-auditeurs"
                          >
                            {field.value && field.value.length > 0 ? (
                              <div className="flex gap-1 flex-wrap">
                                {field.value.map((id) => {
                                  const auditeur = auditeurs?.find((a) => a.id === id);
                                  return auditeur ? (
                                    <Badge key={id} variant="secondary" className="text-xs">
                                      {auditeur.code}
                                    </Badge>
                                  ) : null;
                                })}
                              </div>
                            ) : (
                              <span className="text-muted-foreground">Sélectionner les auditeurs...</span>
                            )}
                            <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-full p-0" align="start">
                        <div className="max-h-64 overflow-y-auto p-1">
                          {auditeurs?.filter(a => a.statut === "actif").map((auditeur) => (
                            <div
                              key={auditeur.id}
                              className="flex items-center space-x-2 rounded-sm px-2 py-1.5 hover-elevate cursor-pointer"
                              onClick={() => {
                                const currentValue = field.value || [];
                                const newValue = currentValue.includes(auditeur.id)
                                  ? currentValue.filter((id) => id !== auditeur.id)
                                  : [...currentValue, auditeur.id];
                                field.onChange(newValue);
                              }}
                              data-testid={`option-auditeur-${auditeur.id}`}
                            >
                              <Checkbox
                                checked={field.value?.includes(auditeur.id)}
                                onCheckedChange={(checked) => {
                                  const currentValue = field.value || [];
                                  const newValue = checked
                                    ? [...currentValue, auditeur.id]
                                    : currentValue.filter((id) => id !== auditeur.id);
                                  field.onChange(newValue);
                                }}
                              />
                              <div className="flex-1 flex items-center justify-between">
                                <span className="font-mono font-semibold">{auditeur.code}</span>
                                <span className="text-sm text-muted-foreground ml-2">
                                  {auditeur.prenom} {auditeur.nom}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </PopoverContent>
                    </Popover>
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
                      <FormLabel>Code d'audit *</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Ex: AUD-2025-001"
                          {...field}
                          data-testid="input-edit-code-audit"
                        />
                      </FormControl>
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
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date d'inspection *</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              className="w-full justify-start text-left font-normal"
                              data-testid="button-edit-date-audit"
                            >
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {field.value ? format(new Date(field.value), "dd/MM/yyyy, HH:mm", { locale: fr }) : "Sélectionner une date"}
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <CalendarComponent
                            mode="single"
                            selected={field.value ? new Date(field.value) : undefined}
                            onSelect={(date) => {
                              if (date) {
                                // Keep existing time or set to current time if new date
                                const currentDate = field.value ? new Date(field.value) : new Date();
                                date.setHours(currentDate.getHours(), currentDate.getMinutes());
                                field.onChange(date.toISOString());
                              }
                            }}
                            initialFocus
                          />
                          <div className="p-3 border-t">
                            <div className="flex gap-2">
                              <Input
                                type="time"
                                value={field.value ? format(new Date(field.value), "HH:mm") : ""}
                                onChange={(e) => {
                                  if (e.target.value && field.value) {
                                    const [hours, minutes] = e.target.value.split(':');
                                    const newDate = new Date(field.value);
                                    newDate.setHours(parseInt(hours), parseInt(minutes));
                                    field.onChange(newDate.toISOString());
                                  }
                                }}
                                className="flex-1"
                              />
                            </div>
                          </div>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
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
                            <SelectItem value="Planifié">Planifié</SelectItem>
                            <SelectItem value="En cours">En cours</SelectItem>
                            <SelectItem value="Réalisé">Réalisé</SelectItem>
                            <SelectItem value="Validé">Validé</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={editForm.control}
                  name="echantillonnage"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Échantillonnage</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Description de l'échantillonnage"
                          {...field}
                          value={field.value || ""}
                          data-testid="textarea-edit-echantillonnage"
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
                      <Select onValueChange={(value) => field.onChange(value || null)} value={field.value || ""}>
                        <FormControl>
                          <SelectTrigger data-testid="select-edit-laboratoire">
                            <SelectValue placeholder="Sélectionner un laboratoire" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="AGQ Maroc">AGQ Maroc</SelectItem>
                          <SelectItem value="LC2A">LC2A</SelectItem>
                          <SelectItem value="CLIC LAB">CLIC LAB</SelectItem>
                          <SelectItem value="AGQ Maroc - LC2A - CLIC LAB">AGQ Maroc - LC2A - CLIC LAB</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={editForm.control}
                  name="idAuditeurs"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Auditeurs *</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              className="w-full justify-between font-normal"
                              data-testid="button-edit-select-auditeurs"
                            >
                              {field.value && field.value.length > 0 ? (
                                <div className="flex gap-1 flex-wrap">
                                  {field.value.map((id) => {
                                    const auditeur = auditeurs?.find((a) => a.id === id);
                                    return auditeur ? (
                                      <Badge key={id} variant="secondary" className="text-xs">
                                        {auditeur.code}
                                      </Badge>
                                    ) : null;
                                  })}
                                </div>
                              ) : (
                                <span className="text-muted-foreground">Sélectionner les auditeurs...</span>
                              )}
                              <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-full p-0" align="start">
                          <div className="max-h-64 overflow-y-auto p-1">
                            {auditeurs?.filter(a => a.statut === "actif").map((auditeur) => (
                              <div
                                key={auditeur.id}
                                className="flex items-center space-x-2 rounded-sm px-2 py-1.5 hover-elevate cursor-pointer"
                                onClick={() => {
                                  const currentValue = field.value || [];
                                  const newValue = currentValue.includes(auditeur.id)
                                    ? currentValue.filter((id) => id !== auditeur.id)
                                    : [...currentValue, auditeur.id];
                                  field.onChange(newValue);
                                }}
                              >
                                <Checkbox
                                  checked={field.value?.includes(auditeur.id)}
                                  onCheckedChange={(checked) => {
                                    const currentValue = field.value || [];
                                    const newValue = checked
                                      ? [...currentValue, auditeur.id]
                                      : currentValue.filter((id) => id !== auditeur.id);
                                    field.onChange(newValue);
                                  }}
                                />
                                <div className="flex-1 flex items-center justify-between">
                                  <span className="font-mono font-semibold">{auditeur.code}</span>
                                  <span className="text-sm text-muted-foreground ml-2">
                                    {auditeur.prenom} {auditeur.nom}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </PopoverContent>
                      </Popover>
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

                {/* Échantillonnage */}
                {auditDetails.echantillonnage && (
                  <div className="space-y-2">
                    <h3 className="font-semibold">Échantillonnage</h3>
                    <p className="text-sm text-muted-foreground" data-testid="text-audit-echantillonnage">
                      {auditDetails.echantillonnage}
                    </p>
                  </div>
                )}

                {/* Laboratoire */}
                {auditDetails.laboratoire && (
                  <div className="space-y-2">
                    <h3 className="font-semibold">Laboratoire</h3>
                    <p className="text-sm text-muted-foreground" data-testid="text-audit-laboratoire">
                      {auditDetails.laboratoire}
                    </p>
                  </div>
                )}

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
                            {auditDetails.operateur.riskLevel}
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
                        <CardContent className="p-0">
                          <div className="aspect-video bg-muted relative">
                            <img
                              src={photo.lienPhoto}
                              alt={photo.description || "Photo d'audit"}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="p-3 space-y-1">
                            {photo.description && (
                              <p className="text-sm font-medium">{photo.description}</p>
                            )}
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <MapPin className="w-3 h-3" />
                              <span>{photo.latitude}, {photo.longitude}</span>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {format(new Date(photo.dateHeure), "dd/MM/yyyy à HH:mm", { locale: fr })}
                            </p>
                          </div>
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
