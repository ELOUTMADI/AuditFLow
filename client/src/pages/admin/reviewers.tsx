import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Search, UserCheck } from "lucide-react";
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
import { useForm } from "react-hook-form";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Skeleton } from "@/components/ui/skeleton";
import { z } from "zod";

type Reviewer = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: string;
  statut: string;
  idOrganisation: string | null;
  createdAt: Date | string | null;
};

const createReviewerSchema = z.object({
  email: z.string().email("Email invalide"),
  firstName: z.string().min(1, "Le prénom est requis"),
  lastName: z.string().min(1, "Le nom est requis"),
  password: z.string().min(6, "Le mot de passe doit contenir au moins 6 caractères"),
  statut: z.enum(["actif", "inactif"]),
});

const updateReviewerSchema = createReviewerSchema.extend({
  password: z.string().min(6, "Le mot de passe doit contenir au moins 6 caractères").or(z.literal("")).optional(),
});

type CreateReviewerForm = z.infer<typeof createReviewerSchema>;
type UpdateReviewerForm = z.infer<typeof updateReviewerSchema>;

export default function ReviewersPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingReviewer, setEditingReviewer] = useState<Reviewer | null>(null);
  const { toast } = useToast();

  const { data: reviewers, isLoading } = useQuery<Reviewer[]>({
    queryKey: ["/api/reviewers"],
  });

  const form = useForm<CreateReviewerForm | UpdateReviewerForm>({
    resolver: zodResolver(editingReviewer ? updateReviewerSchema : createReviewerSchema),
    defaultValues: {
      email: "",
      firstName: "",
      lastName: "",
      password: "",
      statut: "actif",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: CreateReviewerForm) => {
      await apiRequest("POST", "/api/reviewers", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reviewers"] });
      toast({
        title: "Reviewer créé",
        description: "Le compte reviewer a été créé avec succès",
      });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de créer le reviewer",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<UpdateReviewerForm> }) => {
      await apiRequest("PATCH", `/api/reviewers/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reviewers"] });
      toast({
        title: "Reviewer modifié",
        description: "Le reviewer a été modifié avec succès",
      });
      setIsDialogOpen(false);
      setEditingReviewer(null);
      form.reset();
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de modifier le reviewer",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/reviewers/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reviewers"] });
      toast({
        title: "Reviewer supprimé",
        description: "Le reviewer a été supprimé avec succès",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de supprimer le reviewer",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (data: CreateReviewerForm | UpdateReviewerForm) => {
    if (editingReviewer) {
      const updateData: Partial<UpdateReviewerForm> = {
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        statut: data.statut,
      };
      if (data.password && data.password.trim() !== "") {
        updateData.password = data.password;
      }
      updateMutation.mutate({ id: editingReviewer.id, data: updateData });
    } else {
      createMutation.mutate(data as CreateReviewerForm);
    }
  };

  const handleEdit = (reviewer: Reviewer) => {
    setEditingReviewer(reviewer);
    form.reset({
      email: reviewer.email,
      firstName: reviewer.firstName || "",
      lastName: reviewer.lastName || "",
      password: "",
      statut: reviewer.statut as "actif" | "inactif",
    });
    setIsDialogOpen(true);
  };

  const filteredReviewers = reviewers?.filter((r) =>
    `${r.firstName} ${r.lastName} ${r.email}`.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStatusBadge = (statut: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      actif: { label: "Actif", className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" },
      inactif: { label: "Inactif", className: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200" },
    };
    const variant = variants[statut] || variants.actif;
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold mb-2">Reviewers</h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            Gérez les comptes reviewers pour les validations d'audits
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingReviewer(null);
            form.reset({
              email: "",
              firstName: "",
              lastName: "",
              password: "",
              statut: "actif",
            });
            setIsDialogOpen(true);
          }}
          data-testid="button-add-reviewer"
        >
          <Plus className="w-4 h-4 mr-2" />
          Nouveau reviewer
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-lg">Liste des reviewers</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
                data-testid="input-search-reviewers"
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
                  <TableHead>Nom</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredReviewers?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                      Aucun reviewer trouvé
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredReviewers?.map((reviewer) => (
                    <TableRow key={reviewer.id} data-testid={`row-reviewer-${reviewer.id}`}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10">
                            <UserCheck className="w-5 h-5 text-primary" />
                          </div>
                          <span className="font-medium">
                            {reviewer.firstName} {reviewer.lastName}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{reviewer.email}</TableCell>
                      <TableCell>{getStatusBadge(reviewer.statut)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleEdit(reviewer)}
                            data-testid={`button-edit-reviewer-${reviewer.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => {
                              if (confirm("Êtes-vous sûr de vouloir supprimer ce reviewer ?")) {
                                deleteMutation.mutate(reviewer.id);
                              }
                            }}
                            data-testid={`button-delete-reviewer-${reviewer.id}`}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingReviewer ? "Modifier le reviewer" : "Nouveau reviewer"}
            </DialogTitle>
            <DialogDescription>
              {editingReviewer
                ? "Modifiez les informations du reviewer"
                : "Créez un nouveau compte reviewer"}
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="firstName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Prénom</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Prénom" data-testid="input-reviewer-firstname" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="lastName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nom</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Nom" data-testid="input-reviewer-lastname" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input {...field} type="email" placeholder="email@exemple.com" data-testid="input-reviewer-email" />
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
                    <FormLabel>
                      Mot de passe {editingReviewer && "(laisser vide pour ne pas modifier)"}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="password"
                        placeholder={editingReviewer ? "••••••" : "Mot de passe"}
                        data-testid="input-reviewer-password"
                      />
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
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-reviewer-statut">
                          <SelectValue placeholder="Sélectionner un statut" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="actif">Actif</SelectItem>
                        <SelectItem value="inactif">Inactif</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Annuler
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  data-testid="button-submit-reviewer"
                >
                  {editingReviewer ? "Modifier" : "Créer"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
