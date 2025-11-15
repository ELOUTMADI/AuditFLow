import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Search, Calendar } from "lucide-react";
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
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Audit, InsertAudit, Auditeur, SiteAudit, TypeAudit } from "@shared/schema";
import { useForm } from "react-hook-form";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertAuditSchema } from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

export default function AuditsPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { toast } = useToast();

  const { data: audits, isLoading } = useQuery<Audit[]>({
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

  const form = useForm<InsertAudit>({
    resolver: zodResolver(insertAuditSchema),
    defaultValues: {
      idAuditeur: "",
      idSiteAudit: "",
      idTypeAudit: "",
      dateAudit: new Date(),
      statutAudit: "planifie",
      latitude: null,
      longitude: null,
      observations: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: InsertAudit) => {
      await apiRequest("POST", "/api/audits", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/audits"] });
      toast({
        title: "Audit créé",
        description: "L'audit a été créé et assigné avec succès",
      });
      setIsDialogOpen(false);
      form.reset();
    },
  });

  const handleSubmit = (data: InsertAudit) => {
    createMutation.mutate(data);
  };

  const filteredAudits = audits?.filter((a) =>
    searchTerm === "" || 
    JSON.stringify(a).toLowerCase().includes(searchTerm.toLowerCase())
  );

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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold mb-2">Audits</h1>
          <p className="text-muted-foreground">
            Créez et gérez les audits assignés aux auditeurs
          </p>
        </div>
        <Button
          onClick={() => {
            form.reset();
            setIsDialogOpen(true);
          }}
          data-testid="button-create-audit"
        >
          <Plus className="w-4 h-4 mr-2" />
          Nouvel Audit
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher un audit..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
                data-testid="input-search-audit"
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
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Site</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Auditeur</TableHead>
                  <TableHead>Statut</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAudits?.map((audit) => (
                  <TableRow key={audit.id} data-testid={`row-audit-${audit.id}`}>
                    <TableCell className="font-mono text-sm">
                      {format(new Date(audit.dateAudit), "dd/MM/yyyy HH:mm", { locale: fr })}
                    </TableCell>
                    <TableCell className="font-medium">
                      Site ID: {audit.idSiteAudit.substring(0, 8)}...
                    </TableCell>
                    <TableCell>
                      Type ID: {audit.idTypeAudit.substring(0, 8)}...
                    </TableCell>
                    <TableCell>
                      Auditeur ID: {audit.idAuditeur.substring(0, 8)}...
                    </TableCell>
                    <TableCell>{getStatusBadge(audit.statutAudit)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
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
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="idAuditeur"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Auditeur</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-auditeur">
                          <SelectValue placeholder="Sélectionner un auditeur..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {auditeurs?.filter(a => a.statut === "actif").map((auditeur) => (
                          <SelectItem key={auditeur.id} value={auditeur.id}>
                            {auditeur.prenom} {auditeur.nom}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="idSiteAudit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Site d'audit</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-site">
                            <SelectValue placeholder="Sélectionner un site..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {sites?.map((site) => (
                            <SelectItem key={site.id} value={site.id}>
                              {site.nomSite} ({site.province})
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
                  name="idTypeAudit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Type d'audit</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-type">
                            <SelectValue placeholder="Sélectionner un type..." />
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
              <FormField
                control={form.control}
                name="dateAudit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date et heure de l'audit</FormLabel>
                    <FormControl>
                      <Input
                        type="datetime-local"
                        {...field}
                        value={field.value instanceof Date ? field.value.toISOString().slice(0, 16) : ""}
                        onChange={(e) => field.onChange(new Date(e.target.value))}
                        data-testid="input-date-audit"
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
                  <Calendar className="w-4 h-4 mr-2" />
                  Créer l'audit
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
