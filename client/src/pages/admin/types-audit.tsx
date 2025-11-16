import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, RefreshCw, Package } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { TypeAudit, InsertTypeAudit } from "@shared/schema";

export default function TypesAuditPage() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState<InsertTypeAudit>({
    typeAudit: "",
    description: "",
  });

  const { data: types, isLoading } = useQuery<TypeAudit[]>({
    queryKey: ["/api/types-audit"],
  });

  const seedMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/types-audit/seed");
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/types-audit"] });
      toast({
        title: "Types d'audit initialisés",
        description: `${data.created?.length || 0} types ajoutés. Total: ${data.total}`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Impossible d'initialiser les types",
        variant: "destructive",
      });
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: InsertTypeAudit) => {
      return await apiRequest("POST", "/api/types-audit", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/types-audit"] });
      toast({
        title: "Type créé",
        description: "Le type d'audit a été ajouté avec succès",
      });
      setDialogOpen(false);
      setFormData({ typeAudit: "", description: "" });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de créer le type",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.typeAudit.trim()) {
      toast({
        title: "Erreur",
        description: "Le nom du type est requis",
        variant: "destructive",
      });
      return;
    }
    createMutation.mutate(formData);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Types d'Audit</h1>
          <p className="text-sm sm:text-base text-muted-foreground mt-1">
            Gérer les différents types d'audit disponibles
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <Button
            variant="outline"
            onClick={() => seedMutation.mutate()}
            disabled={seedMutation.isPending}
            data-testid="button-seed-types"
            className="w-full sm:w-auto"
          >
            {seedMutation.isPending ? (
              <>
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                Initialisation...
              </>
            ) : (
              <>
                <Package className="mr-2 h-4 w-4" />
                Initialiser les types par défaut
              </>
            )}
          </Button>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-type" className="w-full sm:w-auto">
                <Plus className="mr-2 h-4 w-4" />
                Ajouter un type
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Nouveau type d'audit</DialogTitle>
                <DialogDescription>
                  Ajouter un nouveau type d'audit au système
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit}>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="typeAudit">Type d'audit *</Label>
                    <Input
                      id="typeAudit"
                      value={formData.typeAudit}
                      onChange={(e) => setFormData({ ...formData, typeAudit: e.target.value })}
                      placeholder="ex: Phase initiale"
                      data-testid="input-type-audit"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={formData.description || ""}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Description du type d'audit"
                      rows={3}
                      data-testid="input-description"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDialogOpen(false)}
                    data-testid="button-cancel"
                  >
                    Annuler
                  </Button>
                  <Button
                    type="submit"
                    disabled={createMutation.isPending}
                    data-testid="button-submit"
                  >
                    {createMutation.isPending ? "Création..." : "Créer"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader>
                <div className="h-6 bg-muted rounded w-3/4"></div>
              </CardHeader>
              <CardContent>
                <div className="h-4 bg-muted rounded w-full"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : types && types.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {types.map((type) => (
            <Card key={type.id} className="hover-elevate" data-testid={`card-type-${type.id}`}>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  {type.typeAudit}
                  <Badge variant="outline" className="ml-auto">
                    {type.typeAudit.toLowerCase().includes("phase") ? "Initial" : 
                     type.typeAudit.toLowerCase().includes("surveillance") ? "Récurrent" :
                     type.typeAudit.toLowerCase().includes("investigation") ? "Spécial" : "Standard"}
                  </Badge>
                </CardTitle>
                {type.description && (
                  <CardDescription className="mt-2">
                    {type.description}
                  </CardDescription>
                )}
              </CardHeader>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Package className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground text-center mb-4">
              Aucun type d'audit configuré
            </p>
            <Button
              variant="outline"
              onClick={() => seedMutation.mutate()}
              disabled={seedMutation.isPending}
              data-testid="button-seed-empty"
            >
              <Package className="mr-2 h-4 w-4" />
              Initialiser les types par défaut
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
