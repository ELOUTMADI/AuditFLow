import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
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
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Operateur, InsertOperateur, TypeAudit } from "@shared/schema";
import { useForm } from "react-hook-form";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertOperateurSchema } from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

export default function OperateursPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingOperateur, setEditingOperateur] = useState<Operateur | null>(null);
  const { toast } = useToast();

  const { data: operateurs, isLoading } = useQuery<Operateur[]>({
    queryKey: ["/api/operateurs"],
  });

  const { data: typesAudit } = useQuery<TypeAudit[]>({
    queryKey: ["/api/types-audit"],
  });

  const form = useForm<InsertOperateur>({
    resolver: zodResolver(insertOperateurSchema),
    defaultValues: {
      nomOperateur: "",
      adresse: "",
      province: "",
      telephone: "",
      courriel: "",
      idTypeAudit: null,
      dateSignatureContrat: null,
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

  const handleEdit = (operateur: Operateur) => {
    setEditingOperateur(operateur);
    form.reset({
      nomOperateur: operateur.nomOperateur,
      adresse: operateur.adresse || "",
      province: operateur.province || "",
      telephone: operateur.telephone || "",
      courriel: operateur.courriel || "",
      idTypeAudit: operateur.idTypeAudit || null,
      dateSignatureContrat: operateur.dateSignatureContrat || null,
    });
    setIsDialogOpen(true);
  };

  const filteredOperateurs = operateurs?.filter((o) =>
    `${o.nomOperateur} ${o.province}`.toLowerCase().includes(searchTerm.toLowerCase())
  );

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
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher un opérateur..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
                data-testid="input-search-operateur"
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
                    <TableHead className="hidden md:table-cell">Province</TableHead>
                    <TableHead className="hidden lg:table-cell">Courriel</TableHead>
                    <TableHead className="hidden lg:table-cell">Téléphone</TableHead>
                    <TableHead className="hidden lg:table-cell">Date Contrat</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredOperateurs?.map((operateur) => (
                    <TableRow key={operateur.id} data-testid={`row-operateur-${operateur.id}`}>
                      <TableCell className="font-medium">
                        <div className="min-w-[120px]">
                          <div>{operateur.nomOperateur}</div>
                          <div className="text-xs text-muted-foreground md:hidden mt-1">
                            {operateur.province || "-"}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">{operateur.province || "-"}</TableCell>
                      <TableCell className="hidden lg:table-cell font-mono text-sm">{operateur.courriel || "-"}</TableCell>
                      <TableCell className="hidden lg:table-cell font-mono text-sm">{operateur.telephone || "-"}</TableCell>
                      <TableCell className="hidden lg:table-cell font-mono text-sm">
                        {operateur.dateSignatureContrat
                          ? format(new Date(operateur.dateSignatureContrat), "dd/MM/yyyy", { locale: fr })
                          : "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(operateur)}
                            data-testid={`button-edit-operateur-${operateur.id}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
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
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="nomOperateur"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nom de l'opérateur</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-nom-operateur" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="adresse"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Adresse</FormLabel>
                    <FormControl>
                      <Textarea {...field} value={field.value || ""} rows={2} data-testid="input-adresse" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="province"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Province</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value || ""} data-testid="input-province" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="idTypeAudit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Type d'audit</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value || undefined}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-type-audit">
                            <SelectValue placeholder="Sélectionner..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {typesAudit?.map((type) => (
                            <SelectItem key={type.id} value={type.id}>
                              {type.typeAudit}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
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
                        <Input type="email" {...field} value={field.value || ""} data-testid="input-courriel-op" />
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
                        <Input {...field} value={field.value || ""} data-testid="input-telephone-op" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="dateSignatureContrat"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date de signature du contrat</FormLabel>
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
    </div>
  );
}
