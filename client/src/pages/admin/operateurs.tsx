import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Eye, Building2, MapPin, Mail, Phone, Calendar, FileCheck, Award } from "lucide-react";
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Operateur, InsertOperateur } from "@shared/schema";
import { useForm } from "react-hook-form";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertOperateurSchema } from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

export default function OperateursPage() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingOperateur, setEditingOperateur] = useState<Operateur | null>(null);
  const [viewingOperateurId, setViewingOperateurId] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    code: "",
    name: "",
    governorate: "",
    city: "",
    email: "",
    phone: "",
    statutPaiement: "",
  });
  const { toast } = useToast();

  const { data: operateurs, isLoading } = useQuery<Operateur[]>({
    queryKey: ["/api/operateurs"],
  });

  const form = useForm<InsertOperateur>({
    resolver: zodResolver(insertOperateurSchema),
    defaultValues: {
      riskLevel: "",
      code: "",
      nomOperateur: "",
      governorate: null,
      adresse: "",
      city: "",
      zipCode: null,
      courriel: "",
      telephone: "",
      fax: null,
      dateSignatureContrat: null,
      certificateProgramme: "",
      activite: "" as any,
      alreadyCertified: "no",
      deliberationRequested: null,
      statutPaiement: null,
      montantTotal: null,
      montantPaye: null,
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: InsertOperateur) => {
      await apiRequest("POST", "/api/operateurs", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/operateurs"] });
      toast({
        title: "Opérateur créé",
        description: "L'opérateur a été créé avec succès",
      });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: (error: any) => {
      let errorMessage = "Une erreur s'est produite lors de la création de l'opérateur";
      
      if (error?.message) {
        const match = error.message.match(/\d+:\s*(.+)/);
        if (match && match[1]) {
          try {
            const errorData = JSON.parse(match[1]);
            errorMessage = errorData.error || errorMessage;
          } catch {
            errorMessage = match[1];
          }
        }
      }
      
      toast({
        title: "Erreur",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: InsertOperateur }) => {
      await apiRequest("PATCH", `/api/operateurs/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/operateurs"] });
      toast({
        title: "Opérateur modifié",
        description: "L'opérateur a été modifié avec succès",
      });
      setIsDialogOpen(false);
      setEditingOperateur(null);
      form.reset();
    },
    onError: (error: any) => {
      let errorMessage = "Une erreur s'est produite lors de la modification de l'opérateur";
      
      if (error?.message) {
        const match = error.message.match(/\d+:\s*(.+)/);
        if (match && match[1]) {
          try {
            const errorData = JSON.parse(match[1]);
            errorMessage = errorData.error || errorMessage;
          } catch {
            errorMessage = match[1];
          }
        }
      }
      
      toast({
        title: "Erreur",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/operateurs/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/operateurs"] });
      toast({
        title: "Opérateur supprimé",
        description: "L'opérateur a été supprimé avec succès",
      });
    },
  });

  const handleSubmit = (data: InsertOperateur) => {
    if (editingOperateur) {
      updateMutation.mutate({ id: editingOperateur.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = (operateur: Operateur, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditingOperateur(operateur);
    form.reset({
      riskLevel: operateur.riskLevel || "",
      code: operateur.code || "",
      nomOperateur: operateur.nomOperateur,
      governorate: operateur.governorate || null,
      adresse: operateur.adresse || "",
      city: operateur.city || "",
      zipCode: operateur.zipCode || null,
      courriel: operateur.courriel || "",
      telephone: operateur.telephone || "",
      fax: operateur.fax || null,
      dateSignatureContrat: operateur.dateSignatureContrat || null,
      certificateProgramme: operateur.certificateProgramme || "",
      activite: (operateur.activite as "A" | "B" | "C" | "D" | "E" | "F") || "" as any,
      alreadyCertified: (operateur.alreadyCertified as "yes" | "no") || "no",
      deliberationRequested: (operateur.deliberationRequested as "yes" | "no" | null) || null,
      statutPaiement: (operateur.statutPaiement as "Payé" | "Partiel" | "En attente" | null) || null,
      montantTotal: operateur.montantTotal ? parseFloat(operateur.montantTotal as string) : null,
      montantPaye: operateur.montantPaye ? parseFloat(operateur.montantPaye as string) : null,
    });
    setIsDialogOpen(true);
  };

  const handleView = (operateur: Operateur) => {
    setViewingOperateurId(operateur.id);
  };

  const filteredOperateurs = operateurs?.filter((o) => {
    const matchesCode = !filters.code || (o.code || "").toLowerCase().includes(filters.code.toLowerCase());
    const matchesName = !filters.name || o.nomOperateur.toLowerCase().includes(filters.name.toLowerCase());
    const matchesGovernorate = !filters.governorate || (o.governorate || "").toLowerCase().includes(filters.governorate.toLowerCase());
    const matchesCity = !filters.city || (o.city || "").toLowerCase().includes(filters.city.toLowerCase());
    const matchesEmail = !filters.email || (o.courriel || "").toLowerCase().includes(filters.email.toLowerCase());
    const matchesPhone = !filters.phone || (o.telephone || "").toLowerCase().includes(filters.phone.toLowerCase());
    const matchesStatut = !filters.statutPaiement || (o.statutPaiement || "En attente") === filters.statutPaiement;
    
    return matchesCode && matchesName && matchesGovernorate && matchesCity && matchesEmail && matchesPhone && matchesStatut;
  });

  // Derive the viewing operator from the current data to ensure we always have fresh data
  const viewingOperateur = viewingOperateurId 
    ? operateurs?.find(o => o.id === viewingOperateurId) || null
    : null;

  // Auto-close detail dialog if the operator was deleted or no longer exists
  useEffect(() => {
    if (viewingOperateurId && !viewingOperateur && operateurs) {
      setViewingOperateurId(null);
    }
  }, [viewingOperateurId, viewingOperateur, operateurs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold mb-2">Opérateurs</h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            Gérez les opérateurs et leurs sites
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingOperateur(null);
            form.reset();
            setIsDialogOpen(true);
          }}
          data-testid="button-add-operateur"
          className="w-full sm:w-auto"
        >
          <Plus className="w-4 h-4 mr-2" />
          Nouvel Opérateur
        </Button>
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
                    <TableHead>Name</TableHead>
                    <TableHead className="max-md:hidden">Governorate</TableHead>
                    <TableHead className="max-lg:hidden">City</TableHead>
                    <TableHead className="max-lg:hidden">Email</TableHead>
                    <TableHead className="max-lg:hidden">Phone</TableHead>
                    <TableHead className="max-xl:hidden">Statut de paiement</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="py-2">
                      <Input
                        placeholder="Filtrer..."
                        value={filters.code}
                        onChange={(e) => setFilters({...filters, code: e.target.value})}
                        className="h-8 text-xs"
                        data-testid="filter-code"
                      />
                    </TableHead>
                    <TableHead className="py-2">
                      <Input
                        placeholder="Filtrer..."
                        value={filters.name}
                        onChange={(e) => setFilters({...filters, name: e.target.value})}
                        className="h-8 text-xs"
                        data-testid="filter-name"
                      />
                    </TableHead>
                    <TableHead className="max-md:hidden py-2">
                      <Input
                        placeholder="Filtrer..."
                        value={filters.governorate}
                        onChange={(e) => setFilters({...filters, governorate: e.target.value})}
                        className="h-8 text-xs"
                        data-testid="filter-governorate"
                      />
                    </TableHead>
                    <TableHead className="max-lg:hidden py-2">
                      <Input
                        placeholder="Filtrer..."
                        value={filters.city}
                        onChange={(e) => setFilters({...filters, city: e.target.value})}
                        className="h-8 text-xs"
                        data-testid="filter-city"
                      />
                    </TableHead>
                    <TableHead className="max-lg:hidden py-2">
                      <Input
                        placeholder="Filtrer..."
                        value={filters.email}
                        onChange={(e) => setFilters({...filters, email: e.target.value})}
                        className="h-8 text-xs"
                        data-testid="filter-email"
                      />
                    </TableHead>
                    <TableHead className="max-lg:hidden py-2">
                      <Input
                        placeholder="Filtrer..."
                        value={filters.phone}
                        onChange={(e) => setFilters({...filters, phone: e.target.value})}
                        className="h-8 text-xs"
                        data-testid="filter-phone"
                      />
                    </TableHead>
                    <TableHead className="max-xl:hidden py-2">
                      <Select
                        value={filters.statutPaiement || "all"}
                        onValueChange={(value) => setFilters({...filters, statutPaiement: value === "all" ? "" : value})}
                      >
                        <SelectTrigger className="h-8 text-xs" data-testid="filter-statut">
                          <SelectValue placeholder="Tous" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Tous</SelectItem>
                          <SelectItem value="Payé">Payé</SelectItem>
                          <SelectItem value="Partiel">Partiel</SelectItem>
                          <SelectItem value="En attente">En attente</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableHead>
                    <TableHead className="text-right py-2"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredOperateurs?.map((operateur) => (
                    <TableRow 
                      key={operateur.id} 
                      data-testid={`row-operateur-${operateur.id}`}
                      className="cursor-pointer hover-elevate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      onClick={() => handleView(operateur)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleView(operateur);
                        }
                      }}
                      tabIndex={0}
                      role="button"
                      aria-label={`View details for ${operateur.nomOperateur}`}
                    >
                      <TableCell className="font-medium font-mono">
                        <div>{operateur.code}</div>
                      </TableCell>
                      <TableCell className="font-medium">
                        <div className="min-w-[120px]">
                          <div>{operateur.nomOperateur}</div>
                          <div className="text-xs text-muted-foreground md:hidden mt-1">
                            {operateur.governorate || "-"}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="max-md:hidden">{operateur.governorate || "-"}</TableCell>
                      <TableCell className="max-lg:hidden">{operateur.city || "-"}</TableCell>
                      <TableCell className="max-lg:hidden font-mono text-sm">{operateur.courriel || "-"}</TableCell>
                      <TableCell className="max-lg:hidden font-mono text-sm">{operateur.telephone || "-"}</TableCell>
                      <TableCell className="max-xl:hidden">
                        <div className="inline-flex">
                          <div className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${
                            operateur.statutPaiement === 'Payé'
                              ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                              : operateur.statutPaiement === 'Partiel'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200'
                              : 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'
                          }`}>
                            {operateur.statutPaiement || 'En attente'}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => handleEdit(operateur, e)}
                            data-testid={`button-edit-operateur-${operateur.id}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm("Êtes-vous sûr de vouloir supprimer cet opérateur ?")) {
                                deleteMutation.mutate(operateur.id);
                              }
                            }}
                            data-testid={`button-delete-operateur-${operateur.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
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
            <DialogTitle>
              {editingOperateur ? "Modifier l'opérateur" : "Nouvel opérateur"}
            </DialogTitle>
            <DialogDescription>
              Remplissez les informations de l'opérateur
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4 max-h-[70vh] overflow-y-auto pr-2">
              {/* 1. Risk Level (Required) */}
              <FormField
                control={form.control}
                name="riskLevel"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Niveau de risque *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || undefined}>
                      <FormControl>
                        <SelectTrigger data-testid="select-risk-level">
                          <SelectValue placeholder="Sélectionnez le niveau de risque..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Low">Faible</SelectItem>
                        <SelectItem value="Medium">Moyen</SelectItem>
                        <SelectItem value="High">Élevé</SelectItem>
                        <SelectItem value="Critical">Critique</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* 2. Code (Required) */}
              <FormField
                control={form.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Code *</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-code" placeholder="OP-001" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* 3. Name (Required) */}
              <FormField
                control={form.control}
                name="nomOperateur"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nom *</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-nom-operateur" placeholder="Nom de l'entreprise" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* 4. Governorate */}
              <FormField
                control={form.control}
                name="governorate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Gouvernorat</FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value || ""} data-testid="input-governorate" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* 5. Address (Required) */}
              <FormField
                control={form.control}
                name="adresse"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Adresse *</FormLabel>
                    <FormControl>
                      <Textarea {...field} value={field.value || ""} rows={2} data-testid="input-adresse" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                {/* 6. City (Required) */}
                <FormField
                  control={form.control}
                  name="city"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Ville *</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value || ""} data-testid="input-city" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* 7. Zip Code */}
                <FormField
                  control={form.control}
                  name="zipCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Code postal</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value || ""} data-testid="input-zip-code" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* 8. Email (Required) */}
              <FormField
                control={form.control}
                name="courriel"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email *</FormLabel>
                    <FormControl>
                      <Input type="email" {...field} value={field.value || ""} data-testid="input-courriel-op" placeholder="XXXXXX@gmail.com" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                {/* 9. Phone number (Required) */}
                <FormField
                  control={form.control}
                  name="telephone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Numéro de téléphone *</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value || ""} data-testid="input-telephone-op" placeholder="0XXXXXXXXX" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* 10. Fax */}
                <FormField
                  control={form.control}
                  name="fax"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Fax</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value || ""} data-testid="input-fax" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* 11. Contract Start up date */}
              <FormField
                control={form.control}
                name="dateSignatureContrat"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date de début du contrat</FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        {...field}
                        value={field.value ? new Date(field.value).toISOString().split('T')[0] : ""}
                        onChange={(e) => field.onChange(e.target.value ? new Date(e.target.value) : null)}
                        data-testid="input-date-contrat"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* 12. Activity */}
              <FormField
                control={form.control}
                name="activite"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Activité *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || undefined}>
                      <FormControl>
                        <SelectTrigger data-testid="select-type-audit">
                          <SelectValue placeholder="Sélectionnez l'activité..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="A">A</SelectItem>
                        <SelectItem value="B">B</SelectItem>
                        <SelectItem value="C">C</SelectItem>
                        <SelectItem value="D">D</SelectItem>
                        <SelectItem value="E">E</SelectItem>
                        <SelectItem value="F">F</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* 13. Certificate Programme (Required) */}
              <FormField
                control={form.control}
                name="certificateProgramme"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Programme de certification *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || undefined}>
                      <FormControl>
                        <SelectTrigger data-testid="select-certificate-programme">
                          <SelectValue placeholder="Sélectionnez le certificat..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="LAW 39 12">LAW 39 12</SelectItem>
                        <SelectItem value="EU EQ">EU EQ</SelectItem>
                        <SelectItem value="EU EQ NOP">EU EQ NOP</SelectItem>
                        <SelectItem value="EU EQ LAW 39 12">EU EQ LAW 39 12</SelectItem>
                        <SelectItem value="EU EQ 39 12">EU EQ 39 12</SelectItem>
                        <SelectItem value="EU EQ Biosuisse">EU EQ Biosuisse</SelectItem>
                        <SelectItem value="EU EQ 39 12 NOP">EU EQ 39 12 NOP</SelectItem>
                        <SelectItem value="AOP">AOP</SelectItem>
                        <SelectItem value="NOP">NOP</SelectItem>
                        <SelectItem value="IGP">IGP</SelectItem>
                        <SelectItem value="LA">LA</SelectItem>
                        <SelectItem value="DTP 10">DTP 10</SelectItem>
                        <SelectItem value="DTP 29">DTP 29</SelectItem>
                        <SelectItem value="INTRANTS">INTRANTS</SelectItem>
                        <SelectItem value="GLOBAL GAP">GLOBAL GAP</SelectItem>
                        <SelectItem value="BRC">BRC</SelectItem>
                        <SelectItem value="DTP10 DTP29">DTP10 DTP29</SelectItem>
                        <SelectItem value="Know your meal">Know your meal</SelectItem>
                        <SelectItem value="DTP10 DTP29 IGP">DTP10 DTP29 IGP</SelectItem>
                        <SelectItem value="EU EQ LAW 39 12 DTP10 DTP29">EU EQ LAW 39 12 DTP10 DTP29</SelectItem>
                        <SelectItem value="EU EQ LAW 39 12 DTP29">EU EQ LAW 39 12 DTP29</SelectItem>
                        <SelectItem value="LAW 39 12 SDOQ">LAW 39 12 SDOQ</SelectItem>
                        <SelectItem value="SDOQ">SDOQ</SelectItem>
                        <SelectItem value="GACP">GACP</SelectItem>
                        <SelectItem value="GMP">GMP</SelectItem>
                        <SelectItem value="GACP GMP">GACP GMP</SelectItem>
                        <SelectItem value="DTS03">DTS03</SelectItem>
                        <SelectItem value="EU EQ DTP29">EU EQ DTP29</SelectItem>
                        <SelectItem value="NOP LOI 39 12 REG 848 18 BIOSUISSE">NOP LOI 39 12 REG 848 18 BIOSUISSE</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* 14. Already certified operator (Required) */}
              <FormField
                control={form.control}
                name="alreadyCertified"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <FormLabel>Opérateur déjà certifié *</FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={field.onChange}
                        value={field.value}
                        className="flex gap-4"
                      >
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="yes" id="certified-yes" data-testid="radio-certified-yes" />
                          <label htmlFor="certified-yes" className="cursor-pointer">OUI</label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="no" id="certified-no" data-testid="radio-certified-no" />
                          <label htmlFor="certified-no" className="cursor-pointer">Non</label>
                        </div>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* 15. Deliberation requested */}
              <FormField
                control={form.control}
                name="deliberationRequested"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <FormLabel>Délibération demandée</FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={field.onChange}
                        value={field.value || undefined}
                        className="flex gap-4"
                      >
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="yes" id="delib-yes" data-testid="radio-delib-yes" />
                          <label htmlFor="delib-yes" className="cursor-pointer">OUI</label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="no" id="delib-no" data-testid="radio-delib-no" />
                          <label htmlFor="delib-no" className="cursor-pointer">Non</label>
                        </div>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Section de paiement */}
              <div className="space-y-4 pt-4 border-t">
                <h3 className="text-lg font-semibold">Informations de paiement</h3>
                
                {/* 16. Statut de paiement */}
                <FormField
                  control={form.control}
                  name="statutPaiement"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Statut de paiement</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || undefined}>
                        <FormControl>
                          <SelectTrigger data-testid="select-statut-paiement">
                            <SelectValue placeholder="Sélectionner un statut..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="En attente">En attente</SelectItem>
                          <SelectItem value="Partiel">Partiel</SelectItem>
                          <SelectItem value="Payé">Payé</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  {/* 17. Montant total */}
                  <FormField
                    control={form.control}
                    name="montantTotal"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Montant total (MAD)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0.00"
                            {...field}
                            value={field.value || ""}
                            onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : null)}
                            data-testid="input-montant-total"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* 18. Montant payé */}
                  <FormField
                    control={form.control}
                    name="montantPaye"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Montant payé (MAD)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0.00"
                            {...field}
                            value={field.value || ""}
                            onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : null)}
                            data-testid="input-montant-paye"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Affichage du reste à payer */}
                {(form.watch("montantTotal") !== null && form.watch("montantPaye") !== null) && (
                  <div className="p-3 bg-muted rounded-md">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium">Reste à payer:</span>
                      <span className="text-lg font-bold text-primary">
                        {((form.watch("montantTotal") || 0) - (form.watch("montantPaye") || 0)).toFixed(2)} MAD
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setIsDialogOpen(false);
                    setEditingOperateur(null);
                    form.reset();
                  }}
                  data-testid="button-cancel-op"
                >
                  Annuler
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  data-testid="button-submit-operateur"
                >
                  {editingOperateur ? "Modifier" : "Créer"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Dialog de détails de l'opérateur */}
      <Dialog open={!!viewingOperateurId && !!viewingOperateur} onOpenChange={(open) => { if (!open) setViewingOperateurId(null); }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" data-testid="dialog-operateur-details">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="w-5 h-5" />
              Détails de l'opérateur
            </DialogTitle>
            <DialogDescription>
              Informations complètes de l'opérateur
            </DialogDescription>
          </DialogHeader>
          
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : viewingOperateur ? (
            <div className="space-y-6" data-testid="content-operateur-details">
              {/* Section 1: Informations principales */}
              <div>
                <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
                  <FileCheck className="w-4 h-4" />
                  Informations principales
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Risk Level</h4>
                    <div className="flex items-center gap-2">
                      <div className={`px-2 py-1 rounded text-xs font-medium ${
                        viewingOperateur.riskLevel === 'Critical' ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200' :
                        viewingOperateur.riskLevel === 'High' ? 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200' :
                        viewingOperateur.riskLevel === 'Medium' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200' :
                        'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                      }`}>
                        {viewingOperateur.riskLevel}
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Code</h4>
                    <p className="font-mono" data-testid="text-code">{viewingOperateur.code}</p>
                  </div>
                  
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Name</h4>
                    <p className="font-medium" data-testid="text-name">{viewingOperateur.nomOperateur}</p>
                  </div>
                  
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Governorate</h4>
                    <p data-testid="text-governorate">{viewingOperateur.governorate || "-"}</p>
                  </div>
                </div>
              </div>

              {/* Section 2: Adresse & Localisation */}
              <div>
                <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  Adresse & Localisation
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2 md:col-span-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Address</h4>
                    <p className="whitespace-pre-wrap" data-testid="text-address">{viewingOperateur.adresse}</p>
                  </div>
                  
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">City</h4>
                    <p data-testid="text-city">{viewingOperateur.city}</p>
                  </div>
                  
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Zip Code</h4>
                    <p data-testid="text-zip">{viewingOperateur.zipCode || "-"}</p>
                  </div>
                </div>
              </div>

              {/* Section 3: Contact */}
              <div>
                <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  Contact
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Email</h4>
                    <p className="font-mono text-sm" data-testid="text-email">{viewingOperateur.courriel}</p>
                  </div>
                  
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Phone number</h4>
                    <p className="font-mono text-sm" data-testid="text-phone">{viewingOperateur.telephone}</p>
                  </div>
                  
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Fax</h4>
                    <p className="font-mono text-sm" data-testid="text-fax">{viewingOperateur.fax || "-"}</p>
                  </div>
                </div>
              </div>

              {/* Section 4: Certification & Audit */}
              <div>
                <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
                  <Award className="w-4 h-4" />
                  Certification & Audit
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Certificate Programme</h4>
                    <div className="flex items-center gap-2">
                      <div className="px-2 py-1 rounded bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 text-sm font-medium">
                        {viewingOperateur.certificateProgramme}
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Already certified operator</h4>
                    <div className="flex items-center gap-2">
                      <div className={`px-2 py-1 rounded text-sm font-medium ${
                        viewingOperateur.alreadyCertified === 'yes' 
                          ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' 
                          : 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'
                      }`}>
                        {viewingOperateur.alreadyCertified === 'yes' ? 'YES' : 'NO'}
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Deliberation requested</h4>
                    <p data-testid="text-deliberation">
                      {viewingOperateur.deliberationRequested === 'yes' ? 'YES' : 
                       viewingOperateur.deliberationRequested === 'no' ? 'NO' : '-'}
                    </p>
                  </div>
                  
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                      <Calendar className="w-3 h-3" />
                      Contract Start up date
                    </h4>
                    <p data-testid="text-contract-date">
                      {viewingOperateur.dateSignatureContrat 
                        ? format(new Date(viewingOperateur.dateSignatureContrat), "dd/MM/yyyy", { locale: fr })
                        : "-"}
                    </p>
                  </div>
                  
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Activity</h4>
                    <p data-testid="text-activity">
                      {viewingOperateur.activite || "-"}
                    </p>
                  </div>
                </div>

                {/* Section de paiement */}
                <div className="space-y-4 pt-4 border-t">
                  <h3 className="text-lg font-semibold">Informations de paiement</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <h4 className="text-sm font-medium text-muted-foreground">Statut de paiement</h4>
                      <div className="inline-flex">
                        <div className={`px-3 py-1 rounded-full text-sm font-medium ${
                          viewingOperateur.statutPaiement === 'Payé' 
                            ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                            : viewingOperateur.statutPaiement === 'Partiel'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200'
                            : 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'
                        }`} data-testid="text-statut-paiement">
                          {viewingOperateur.statutPaiement || 'En attente'}
                        </div>
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <h4 className="text-sm font-medium text-muted-foreground">Montant total</h4>
                      <p className="text-lg font-semibold" data-testid="text-montant-total">
                        {viewingOperateur.montantTotal ? `${parseFloat(viewingOperateur.montantTotal as string).toFixed(2)} MAD` : '0.00 MAD'}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <h4 className="text-sm font-medium text-muted-foreground">Montant payé</h4>
                      <p className="text-lg font-semibold text-green-600 dark:text-green-400" data-testid="text-montant-paye">
                        {viewingOperateur.montantPaye ? `${parseFloat(viewingOperateur.montantPaye as string).toFixed(2)} MAD` : '0.00 MAD'}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <h4 className="text-sm font-medium text-muted-foreground">Reste à payer</h4>
                      <p className="text-lg font-bold text-primary" data-testid="text-reste-payer">
                        {(() => {
                          const total = viewingOperateur.montantTotal ? parseFloat(viewingOperateur.montantTotal as string) : 0;
                          const paye = viewingOperateur.montantPaye ? parseFloat(viewingOperateur.montantPaye as string) : 0;
                          const reste = total - paye;
                          return `${reste.toFixed(2)} MAD`;
                        })()}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center py-8">
              <p className="text-muted-foreground">Aucune donnée disponible</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
