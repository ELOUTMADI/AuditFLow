import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Search, MapPin } from "lucide-react";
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
import type { SiteAudit, InsertSiteAudit, Operateur } from "@shared/schema";
import { useForm } from "react-hook-form";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertSiteAuditSchema } from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

export default function SitesPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSite, setEditingSite] = useState<SiteAudit | null>(null);
  const { toast } = useToast();

  const { data: sites, isLoading } = useQuery<SiteAudit[]>({
    queryKey: ["/api/sites"],
  });

  const { data: operateurs } = useQuery<Operateur[]>({
    queryKey: ["/api/operateurs"],
  });

  const form = useForm<InsertSiteAudit>({
    resolver: zodResolver(insertSiteAuditSchema),
    defaultValues: {
      nomSite: "",
      adresse: "",
      province: "",
      latitude: null,
      longitude: null,
      idOrganisation: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: InsertSiteAudit) => {
      await apiRequest("POST", "/api/sites", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sites"] });
      toast({
        title: "Site créé",
        description: "Le site a été créé avec succès",
      });
      setIsDialogOpen(false);
      form.reset();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: InsertSiteAudit }) => {
      await apiRequest("PATCH", `/api/sites/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sites"] });
      toast({
        title: "Site modifié",
        description: "Le site a été modifié avec succès",
      });
      setIsDialogOpen(false);
      setEditingSite(null);
      form.reset();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/sites/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sites"] });
      toast({
        title: "Site supprimé",
        description: "Le site a été supprimé avec succès",
      });
    },
  });

  const handleSubmit = (data: InsertSiteAudit) => {
    if (editingSite) {
      updateMutation.mutate({ id: editingSite.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = (site: SiteAudit) => {
    setEditingSite(site);
    form.reset({
      nomSite: site.nomSite,
      adresse: site.adresse || "",
      province: site.province || "",
      latitude: site.latitude || null,
      longitude: site.longitude || null,
      idOrganisation: site.idOrganisation,
    });
    setIsDialogOpen(true);
  };

  const filteredSites = sites?.filter((s) =>
    `${s.nomSite} ${s.province}`.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold mb-2">Sites d'audit</h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            Gérez les sites et leurs localisations
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingSite(null);
            form.reset();
            setIsDialogOpen(true);
          }}
          data-testid="button-add-site"
          className="w-full sm:w-auto"
        >
          <Plus className="w-4 h-4 mr-2" />
          Nouveau Site
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher un site..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
                data-testid="input-search-site"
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
                    <TableHead>Nom du site</TableHead>
                    <TableHead className="hidden md:table-cell">Adresse</TableHead>
                    <TableHead className="hidden lg:table-cell">Province</TableHead>
                    <TableHead className="hidden lg:table-cell">Coordonnées GPS</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSites?.map((site) => (
                    <TableRow key={site.id} data-testid={`row-site-${site.id}`}>
                      <TableCell className="font-medium">
                        <div className="min-w-[120px]">
                          <div>{site.nomSite}</div>
                          <div className="text-xs text-muted-foreground md:hidden mt-1">
                            {site.province || "-"}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">{site.adresse || "-"}</TableCell>
                      <TableCell className="hidden lg:table-cell">{site.province || "-"}</TableCell>
                      <TableCell className="hidden lg:table-cell font-mono text-sm">
                        {site.latitude && site.longitude ? (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {site.latitude}, {site.longitude}
                          </span>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(site)}
                            data-testid={`button-edit-site-${site.id}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              if (confirm("Êtes-vous sûr de vouloir supprimer ce site ?")) {
                                deleteMutation.mutate(site.id);
                              }
                            }}
                            data-testid={`button-delete-site-${site.id}`}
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
              {editingSite ? "Modifier le site" : "Nouveau site"}
            </DialogTitle>
            <DialogDescription>
              Remplissez les informations du site d'audit
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="nomSite"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nom du site</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-nom-site" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="idOrganisation"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Opérateur</FormLabel>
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
                name="adresse"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Adresse</FormLabel>
                    <FormControl>
                      <Textarea {...field} value={field.value || ""} rows={2} data-testid="input-adresse-site" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="province"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Province</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value || ""} data-testid="input-province-site" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="latitude"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Latitude</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="any"
                          {...field}
                          value={field.value || ""}
                          onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : null)}
                          data-testid="input-latitude"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="longitude"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Longitude</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="any"
                          {...field}
                          value={field.value || ""}
                          onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : null)}
                          data-testid="input-longitude"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setIsDialogOpen(false);
                    setEditingSite(null);
                    form.reset();
                  }}
                  data-testid="button-cancel-site"
                >
                  Annuler
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  data-testid="button-submit-site"
                >
                  {editingSite ? "Modifier" : "Créer"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
