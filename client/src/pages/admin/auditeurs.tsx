import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Search, Eye, MapPin } from "lucide-react";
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
import type { Auditeur, InsertAuditeur, CreateAuditeurWithAccount, MouvementAuditeur } from "@shared/schema";
import { useForm } from "react-hook-form";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertAuditeurSchema, createAuditeurWithAccountSchema } from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";
import { z } from "zod";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

export default function AuditeursPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isDetailsDialogOpen, setIsDetailsDialogOpen] = useState(false);
  const [editingAuditeur, setEditingAuditeur] = useState<Auditeur | null>(null);
  const [viewingAuditeur, setViewingAuditeur] = useState<Auditeur | null>(null);
  const { toast } = useToast();

  const { data: auditeurs, isLoading } = useQuery<Auditeur[]>({
    queryKey: ["/api/auditeurs"],
  });

  const { data: lastPosition, isLoading: isLoadingPosition } = useQuery<MouvementAuditeur | null>({
    queryKey: ["/api/auditeurs", viewingAuditeur?.id, "last-position"],
    queryFn: async () => {
      if (!viewingAuditeur) return null;
      const response = await fetch(`/api/auditeurs/${viewingAuditeur.id}/last-position`, {
        credentials: "include",
      });
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!viewingAuditeur,
  });

  const { data: allLastPositions } = useQuery<Record<string, MouvementAuditeur>>({
    queryKey: ["/api/auditeurs/all-last-positions"],
  });

  const form = useForm<CreateAuditeurWithAccount>({
    resolver: zodResolver(createAuditeurWithAccountSchema.extend({
      password: z.string().min(6, "Le mot de passe doit contenir au moins 6 caractères").or(z.literal("")).optional(),
    })),
    defaultValues: {
      code: "",
      nomComplet: "",
      adresse: "",
      telephone: "",
      courriel: "",
      nomUtilisateur: "",
      password: "",
      statut: "actif",
      imageUrl: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: CreateAuditeurWithAccount) => {
      await apiRequest("POST", "/api/auditeurs", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auditeurs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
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
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      toast({
        title: "Auditeur modifié",
        description: "L'auditeur a été modifié avec succès",
      });
      setIsDialogOpen(false);
      setEditingAuditeur(null);
      form.reset();
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de modifier l'auditeur",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/auditeurs/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auditeurs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      toast({
        title: "Auditeur supprimé",
        description: "L'auditeur a été supprimé avec succès",
      });
    },
  });

  const handleSubmit = (data: CreateAuditeurWithAccount) => {
    if (editingAuditeur) {
      const updateData: any = {
        code: data.code,
        nomComplet: data.nomComplet,
        adresse: data.adresse,
        telephone: data.telephone,
        courriel: data.courriel,
        nomUtilisateur: data.nomUtilisateur,
        statut: data.statut,
        imageUrl: data.imageUrl,
      };
      
      // Only include password if it's provided (not empty)
      if (data.password && data.password.trim() !== "") {
        updateData.password = data.password;
      }
      
      updateMutation.mutate({ id: editingAuditeur.id, data: updateData });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = (auditeur: Auditeur) => {
    setEditingAuditeur(auditeur);
    form.reset({
      code: auditeur.code,
      nomComplet: `${auditeur.prenom} ${auditeur.nom}`,
      adresse: auditeur.adresse,
      telephone: auditeur.telephone,
      courriel: auditeur.courriel,
      nomUtilisateur: auditeur.nomUtilisateur,
      statut: auditeur.statut,
      imageUrl: auditeur.imageUrl || "",
      password: "",
    });
    setIsDialogOpen(true);
  };

  const handleView = (auditeur: Auditeur) => {
    setViewingAuditeur(auditeur);
    setIsDetailsDialogOpen(true);
  };

  const filteredAuditeurs = auditeurs?.filter((a) =>
    `${a.prenom} ${a.nom} ${a.courriel}`.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStatusBadge = (statut: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      actif: { label: "Actif", className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" },
      inactif: { label: "Non Actif", className: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200" },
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
                    <TableHead>Code</TableHead>
                    <TableHead>Nom</TableHead>
                    <TableHead className="max-md:hidden">Courriel</TableHead>
                    <TableHead className="max-lg:hidden">Téléphone</TableHead>
                    <TableHead className="max-xl:hidden">Adresse</TableHead>
                    <TableHead className="max-lg:hidden">Dernière localisation</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                {filteredAuditeurs?.map((auditeur) => (
                  <TableRow key={auditeur.id} data-testid={`row-auditeur-${auditeur.id}`}>
                    <TableCell className="font-medium">{auditeur.code}</TableCell>
                    <TableCell className="font-medium">
                      <div className="min-w-[120px]">
                        <div>{auditeur.prenom} {auditeur.nom}</div>
                        <div className="text-xs text-muted-foreground md:hidden mt-1">
                          {auditeur.courriel}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="max-md:hidden font-mono text-sm">
                      {auditeur.courriel}
                    </TableCell>
                    <TableCell className="max-lg:hidden font-mono text-sm">
                      {auditeur.telephone}
                    </TableCell>
                    <TableCell className="max-xl:hidden text-sm">{auditeur.adresse}</TableCell>
                    <TableCell className="max-lg:hidden">
                      {allLastPositions && allLastPositions[auditeur.id] ? (
                        <div className="text-sm" data-testid={`text-last-location-${auditeur.id}`}>
                          <div className="text-muted-foreground">
                            {format(new Date(allLastPositions[auditeur.id].dateHeure), "dd/MM/yyyy HH:mm", { locale: fr })}
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground italic">-</span>
                      )}
                    </TableCell>
                    <TableCell>{getStatusBadge(auditeur.statut)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleView(auditeur)}
                          data-testid={`button-view-auditeur-${auditeur.id}`}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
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
                  name="code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Code*</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Entrez un code valide" data-testid="input-code" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="nomComplet"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nom complet*</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Entrez le nom complet" data-testid="input-nom-complet" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="adresse"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Adresse*</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Entrez une adresse valide" data-testid="input-adresse" />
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
                    <FormLabel>Numéro de téléphone *</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Exemple : 0XXXXXXXXX" data-testid="input-telephone" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="nomUtilisateur"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nom d'utilisateur*</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Entrez un nom d'utilisateur" data-testid="input-nom-utilisateur" />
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
                          <SelectItem value="inactif">Non Actif</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              {/* Section Identifiants d'accès */}
              <div className="border-t pt-4 mt-4">
                <h4 className="text-sm font-medium mb-3">
                  {editingAuditeur ? "Modifier les identifiants d'accès" : "Identifiants d'accès"}
                </h4>
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="courriel"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email de connexion *</FormLabel>
                        <FormControl>
                          <Input type="email" {...field} placeholder="Exemple : nom@domaine.com" data-testid="input-email-connexion" />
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
                          {editingAuditeur ? "Nouveau mot de passe" : "Mot de passe *"}
                        </FormLabel>
                        <FormControl>
                          <Input 
                            type="password" 
                            {...field} 
                            placeholder={editingAuditeur ? "Laisser vide pour conserver l'actuel" : "Entrez le mot de passe"} 
                            data-testid="input-password" 
                          />
                        </FormControl>
                        {editingAuditeur && (
                          <p className="text-xs text-muted-foreground">
                            Laissez vide pour ne pas modifier le mot de passe
                          </p>
                        )}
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
                    <FormLabel>URL de l'image de profil</FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value || ""} placeholder="https://exemple.com/image.jpg (optionnel)" data-testid="input-image-url" />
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

      <Dialog open={isDetailsDialogOpen} onOpenChange={setIsDetailsDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Détails de l'auditeur</DialogTitle>
            <DialogDescription>
              Informations complètes de l'auditeur
            </DialogDescription>
          </DialogHeader>
          {viewingAuditeur && (
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <Avatar className="w-20 h-20">
                  <AvatarImage src={viewingAuditeur.imageUrl || undefined} alt={`${viewingAuditeur.prenom} ${viewingAuditeur.nom}`} />
                  <AvatarFallback className="text-lg">
                    {viewingAuditeur.prenom[0]}{viewingAuditeur.nom[0]}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="text-lg font-semibold">{viewingAuditeur.prenom} {viewingAuditeur.nom}</h3>
                  <p className="text-sm text-muted-foreground">{viewingAuditeur.code}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-1">
                  <Label className="text-muted-foreground">Code</Label>
                  <p className="font-medium" data-testid="detail-code">{viewingAuditeur.code}</p>
                </div>

                <div className="space-y-1">
                  <Label className="text-muted-foreground">Nom complet</Label>
                  <p className="font-medium" data-testid="detail-nom">{viewingAuditeur.prenom} {viewingAuditeur.nom}</p>
                </div>

                <div className="space-y-1">
                  <Label className="text-muted-foreground">E-mail</Label>
                  <p className="font-medium font-mono text-sm" data-testid="detail-courriel">{viewingAuditeur.courriel}</p>
                </div>

                <div className="space-y-1">
                  <Label className="text-muted-foreground">Téléphone</Label>
                  <p className="font-medium font-mono text-sm" data-testid="detail-telephone">{viewingAuditeur.telephone}</p>
                </div>

                <div className="space-y-1">
                  <Label className="text-muted-foreground">Nom d'utilisateur</Label>
                  <p className="font-medium" data-testid="detail-nom-utilisateur">{viewingAuditeur.nomUtilisateur}</p>
                </div>

                <div className="space-y-1">
                  <Label className="text-muted-foreground">Statut</Label>
                  <div data-testid="detail-statut">{getStatusBadge(viewingAuditeur.statut)}</div>
                </div>

                <div className="space-y-1 col-span-2">
                  <Label className="text-muted-foreground">Adresse</Label>
                  <p className="font-medium" data-testid="detail-adresse">{viewingAuditeur.adresse}</p>
                </div>

                {viewingAuditeur.imageUrl && (
                  <div className="space-y-1 col-span-2">
                    <Label className="text-muted-foreground">URL de l'image de profil</Label>
                    <p className="font-medium text-sm break-all text-muted-foreground" data-testid="detail-image-url">{viewingAuditeur.imageUrl}</p>
                  </div>
                )}
              </div>

              <div className="border-t pt-4">
                <div className="flex items-center gap-2 mb-3">
                  <MapPin className="w-4 h-4 text-muted-foreground" />
                  <Label className="text-muted-foreground font-medium">Dernière localisation</Label>
                </div>
                {isLoadingPosition ? (
                  <Skeleton className="h-16 w-full" />
                ) : lastPosition ? (
                  <div className="bg-muted/30 rounded-lg p-4 space-y-2" data-testid="section-last-position">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">Coordonnées :</span>
                      <span className="font-mono text-sm" data-testid="text-coordinates">
                        {parseFloat(lastPosition.latitude).toFixed(6)}, {parseFloat(lastPosition.longitude).toFixed(6)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">Date et heure :</span>
                      <span className="font-medium text-sm" data-testid="text-last-position-date">
                        {format(new Date(lastPosition.dateHeure), "EEEE d MMMM yyyy 'à' HH:mm:ss", { locale: fr })}
                      </span>
                    </div>
                    <a
                      href={`https://www.google.com/maps?q=${lastPosition.latitude},${lastPosition.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sm text-primary hover:underline mt-2"
                      data-testid="link-view-on-map"
                    >
                      <MapPin className="w-3 h-3" />
                      Voir sur Google Maps
                    </a>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground italic" data-testid="text-no-position">
                    Aucune position enregistrée pour cet auditeur
                  </p>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => {
                setIsDetailsDialogOpen(false);
                setViewingAuditeur(null);
              }}
              data-testid="button-close-details"
            >
              Fermer
            </Button>
            <Button
              onClick={() => {
                setIsDetailsDialogOpen(false);
                setViewingAuditeur(null);
                if (viewingAuditeur) {
                  handleEdit(viewingAuditeur);
                }
              }}
              data-testid="button-edit-from-details"
            >
              <Pencil className="w-4 h-4 mr-2" />
              Modifier
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
