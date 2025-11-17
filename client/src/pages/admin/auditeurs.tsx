import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Auditeur, InsertAuditeur, CreateAuditeurWithAccount } from "@shared/schema";
import { useForm } from "react-hook-form";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertAuditeurSchema, createAuditeurWithAccountSchema } from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";

export default function AuditeursPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAuditeur, setEditingAuditeur] = useState<Auditeur | null>(null);
  const { toast } = useToast();

  const { data: auditeurs, isLoading } = useQuery<Auditeur[]>({
    queryKey: ["/api/auditeurs"],
  });

  const form = useForm<CreateAuditeurWithAccount>({
    resolver: zodResolver(createAuditeurWithAccountSchema),
    defaultValues: {
      nom: "",
      prenom: "",
      telephone: "",
      courriel: "",
      specialite: "",
      statut: "actif",
      email: "",
      password: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: CreateAuditeurWithAccount) => {
      await apiRequest("POST", "/api/auditeurs", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auditeurs"] });
      toast({
        title: "Auditeur créé",
        description: "L'auditeur et son compte ont été créés avec succès",
      });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de créer l'auditeur",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: InsertAuditeur }) => {
      await apiRequest("PATCH", `/api/auditeurs/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auditeurs"] });
      toast({
        title: "Auditeur modifié",
        description: "L'auditeur a été modifié avec succès",
      });
      setIsDialogOpen(false);
      setEditingAuditeur(null);
      form.reset();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/auditeurs/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auditeurs"] });
      toast({
        title: "Auditeur supprimé",
        description: "L'auditeur a été supprimé avec succès",
      });
    },
  });

  const handleSubmit = (data: CreateAuditeurWithAccount) => {
    if (editingAuditeur) {
      const updateData: any = {
        nom: data.nom,
        prenom: data.prenom,
        telephone: data.telephone,
        courriel: data.courriel,
        specialite: data.specialite,
        statut: data.statut,
      };
      updateMutation.mutate({ id: editingAuditeur.id, data: updateData });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = (auditeur: Auditeur) => {
    setEditingAuditeur(auditeur);
    form.reset({
      nom: auditeur.nom,
      prenom: auditeur.prenom,
      telephone: auditeur.telephone || "",
      courriel: auditeur.courriel || "",
      specialite: auditeur.specialite || "",
      statut: auditeur.statut,
      email: "",
      password: "",
    });
    setIsDialogOpen(true);
  };

  const filteredAuditeurs = auditeurs?.filter((a) =>
    `${a.prenom} ${a.nom} ${a.courriel}`.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStatusBadge = (statut: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      actif: { label: "Actif", className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" },
      inactif: { label: "Inactif", className: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200" },
      en_conge: { label: "En congé", className: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200" },
    };
    const variant = variants[statut] || variants.actif;
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold mb-2">Auditeurs</h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            Gérez les auditeurs et leurs informations
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingAuditeur(null);
            form.reset();
            setIsDialogOpen(true);
          }}
          data-testid="button-add-auditeur"
          className="w-full sm:w-auto"
        >
          <Plus className="w-4 h-4 mr-2" />
          Nouvel Auditeur
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher un auditeur..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
                data-testid="input-search-auditeur"
              />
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
                    <TableHead>Nom</TableHead>
                    <TableHead className="max-md:hidden">Courriel</TableHead>
                    <TableHead className="max-lg:hidden">Téléphone</TableHead>
                    <TableHead className="max-lg:hidden">Spécialité</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                {filteredAuditeurs?.map((auditeur) => (
                  <TableRow key={auditeur.id} data-testid={`row-auditeur-${auditeur.id}`}>
                    <TableCell className="font-medium">
                      <div className="min-w-[120px]">
                        <div>{auditeur.prenom} {auditeur.nom}</div>
                        <div className="text-xs text-muted-foreground md:hidden mt-1">
                          {auditeur.courriel || "-"}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="max-md:hidden font-mono text-sm">
                      {auditeur.courriel || "-"}
                    </TableCell>
                    <TableCell className="max-lg:hidden font-mono text-sm">
                      {auditeur.telephone || "-"}
                    </TableCell>
                    <TableCell className="max-lg:hidden">{auditeur.specialite || "-"}</TableCell>
                    <TableCell>{getStatusBadge(auditeur.statut)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(auditeur)}
                          data-testid={`button-edit-auditeur-${auditeur.id}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            if (confirm("Êtes-vous sûr de vouloir supprimer cet auditeur ?")) {
                              deleteMutation.mutate(auditeur.id);
                            }
                          }}
                          data-testid={`button-delete-auditeur-${auditeur.id}`}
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
              {editingAuditeur ? "Modifier l'auditeur" : "Nouvel auditeur"}
            </DialogTitle>
            <DialogDescription>
              Remplissez les informations de l'auditeur
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="prenom"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Prénom</FormLabel>
                      <FormControl>
                        <Input {...field} data-testid="input-prenom" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="nom"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nom</FormLabel>
                      <FormControl>
                        <Input {...field} data-testid="input-nom" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="courriel"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Courriel</FormLabel>
                      <FormControl>
                        <Input type="email" {...field} value={field.value || ""} data-testid="input-courriel" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="telephone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Téléphone</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value || ""} data-testid="input-telephone" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="specialite"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Spécialité</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value || ""} data-testid="input-specialite" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="statut"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Statut</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-statut">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="actif">Actif</SelectItem>
                          <SelectItem value="inactif">Inactif</SelectItem>
                          <SelectItem value="en_conge">En congé</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              {!editingAuditeur && (
                <>
                  <div className="border-t pt-4 mt-4">
                    <p className="text-sm font-medium mb-4 text-muted-foreground">
                      Informations de connexion
                    </p>
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email (connexion) *</FormLabel>
                            <FormControl>
                              <Input type="email" {...field} data-testid="input-email" placeholder="auditeur@example.com" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Mot de passe *</FormLabel>
                            <FormControl>
                              <Input type="password" {...field} data-testid="input-password" placeholder="Minimum 6 caractères" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                </>
              )}
              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setIsDialogOpen(false);
                    setEditingAuditeur(null);
                    form.reset();
                  }}
                  data-testid="button-cancel"
                >
                  Annuler
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  data-testid="button-submit-auditeur"
                >
                  {editingAuditeur ? "Modifier" : "Créer"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
