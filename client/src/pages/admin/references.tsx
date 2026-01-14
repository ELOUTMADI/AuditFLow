import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BookOpen, Plus, Pencil, Trash2, Award, AlertTriangle, FlaskConical, Loader2 } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { ProgrammeCertification, TypeNonConformite, Laboratoire, Activite } from "@shared/schema";

const activiteSchema = z.object({
  code: z.string().min(1, "Le code est requis"),
  description: z.string().optional(),
  statut: z.enum(["actif", "inactif"]).default("actif"),
});

const programmeSchema = z.object({
  nom: z.string().min(1, "Le nom est requis"),
  description: z.string().optional(),
  statut: z.enum(["actif", "inactif"]).default("actif"),
});

const typeNCSchema = z.object({
  nom: z.string().min(1, "Le nom est requis"),
  description: z.string().optional(),
  statut: z.enum(["actif", "inactif"]).default("actif"),
});

const laboratoireSchema = z.object({
  nom: z.string().min(1, "Le nom est requis"),
  adresse: z.string().optional(),
  telephone: z.string().optional(),
  email: z.string().email("Email invalide").optional().or(z.literal("")),
  statut: z.enum(["actif", "inactif"]).default("actif"),
});

export default function ReferencesPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("activites");
  
  // Activités
  const [isActiviteDialogOpen, setIsActiviteDialogOpen] = useState(false);
  const [editingActivite, setEditingActivite] = useState<Activite | null>(null);
  
  // Programmes de Certification
  const [isProgrammeDialogOpen, setIsProgrammeDialogOpen] = useState(false);
  const [editingProgramme, setEditingProgramme] = useState<ProgrammeCertification | null>(null);
  
  // Types de Non-Conformité
  const [isTypeNCDialogOpen, setIsTypeNCDialogOpen] = useState(false);
  const [editingTypeNC, setEditingTypeNC] = useState<TypeNonConformite | null>(null);
  
  // Laboratoires
  const [isLabDialogOpen, setIsLabDialogOpen] = useState(false);
  const [editingLab, setEditingLab] = useState<Laboratoire | null>(null);

  // Query for current user
  const { data: currentUser } = useQuery<{ idOrganisation: string }>({
    queryKey: ["/api/auth/user"],
  });

  // Queries
  const { data: activitesData, isLoading: isLoadingActivites } = useQuery<Activite[]>({
    queryKey: ["/api/activites"],
  });

  const { data: programmes, isLoading: isLoadingProgrammes } = useQuery<ProgrammeCertification[]>({
    queryKey: ["/api/programmes-certification"],
  });

  const { data: typesNC, isLoading: isLoadingTypesNC } = useQuery<TypeNonConformite[]>({
    queryKey: ["/api/types-non-conformite"],
  });

  const { data: laboratoiresData, isLoading: isLoadingLabs } = useQuery<Laboratoire[]>({
    queryKey: ["/api/laboratoires"],
  });

  // Forms
  const activiteForm = useForm<z.infer<typeof activiteSchema>>({
    resolver: zodResolver(activiteSchema),
    defaultValues: { code: "", description: "", statut: "actif" },
  });

  const programmeForm = useForm<z.infer<typeof programmeSchema>>({
    resolver: zodResolver(programmeSchema),
    defaultValues: { nom: "", description: "", statut: "actif" },
  });

  const typeNCForm = useForm<z.infer<typeof typeNCSchema>>({
    resolver: zodResolver(typeNCSchema),
    defaultValues: { nom: "", description: "", statut: "actif" },
  });

  const labForm = useForm<z.infer<typeof laboratoireSchema>>({
    resolver: zodResolver(laboratoireSchema),
    defaultValues: { nom: "", adresse: "", telephone: "", email: "", statut: "actif" },
  });

  // Mutations - Activités
  const createActiviteMutation = useMutation({
    mutationFn: (data: z.infer<typeof activiteSchema>) =>
      apiRequest("POST", "/api/activites", { ...data, idOrganisation: currentUser?.idOrganisation }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/activites"] });
      setIsActiviteDialogOpen(false);
      activiteForm.reset();
      toast({ title: "Activité créée avec succès" });
    },
    onError: () => toast({ title: "Erreur lors de la création", variant: "destructive" }),
  });

  const updateActiviteMutation = useMutation({
    mutationFn: (data: z.infer<typeof activiteSchema> & { id: string }) =>
      apiRequest("PATCH", `/api/activites/${data.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/activites"] });
      setIsActiviteDialogOpen(false);
      setEditingActivite(null);
      activiteForm.reset();
      toast({ title: "Activité modifiée avec succès" });
    },
    onError: () => toast({ title: "Erreur lors de la modification", variant: "destructive" }),
  });

  const deleteActiviteMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest("DELETE", `/api/activites/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/activites"] });
      toast({ title: "Activité supprimée" });
    },
    onError: () => toast({ title: "Erreur lors de la suppression", variant: "destructive" }),
  });

  // Mutations - Programmes
  const createProgrammeMutation = useMutation({
    mutationFn: (data: z.infer<typeof programmeSchema>) =>
      apiRequest("POST", "/api/programmes-certification", { ...data, idOrganisation: currentUser?.idOrganisation }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/programmes-certification"] });
      setIsProgrammeDialogOpen(false);
      programmeForm.reset();
      toast({ title: "Programme créé avec succès" });
    },
    onError: () => toast({ title: "Erreur lors de la création", variant: "destructive" }),
  });

  const updateProgrammeMutation = useMutation({
    mutationFn: (data: z.infer<typeof programmeSchema> & { id: string }) =>
      apiRequest("PATCH", `/api/programmes-certification/${data.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/programmes-certification"] });
      setIsProgrammeDialogOpen(false);
      setEditingProgramme(null);
      programmeForm.reset();
      toast({ title: "Programme modifié avec succès" });
    },
    onError: () => toast({ title: "Erreur lors de la modification", variant: "destructive" }),
  });

  const deleteProgrammeMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest("DELETE", `/api/programmes-certification/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/programmes-certification"] });
      toast({ title: "Programme supprimé" });
    },
    onError: () => toast({ title: "Erreur lors de la suppression", variant: "destructive" }),
  });

  // Mutations - Types NC
  const createTypeNCMutation = useMutation({
    mutationFn: (data: z.infer<typeof typeNCSchema>) =>
      apiRequest("POST", "/api/types-non-conformite", { ...data, idOrganisation: currentUser?.idOrganisation }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/types-non-conformite"] });
      setIsTypeNCDialogOpen(false);
      typeNCForm.reset();
      toast({ title: "Type créé avec succès" });
    },
    onError: () => toast({ title: "Erreur lors de la création", variant: "destructive" }),
  });

  const updateTypeNCMutation = useMutation({
    mutationFn: (data: z.infer<typeof typeNCSchema> & { id: string }) =>
      apiRequest("PATCH", `/api/types-non-conformite/${data.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/types-non-conformite"] });
      setIsTypeNCDialogOpen(false);
      setEditingTypeNC(null);
      typeNCForm.reset();
      toast({ title: "Type modifié avec succès" });
    },
    onError: () => toast({ title: "Erreur lors de la modification", variant: "destructive" }),
  });

  const deleteTypeNCMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest("DELETE", `/api/types-non-conformite/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/types-non-conformite"] });
      toast({ title: "Type supprimé" });
    },
    onError: () => toast({ title: "Erreur lors de la suppression", variant: "destructive" }),
  });

  // Mutations - Laboratoires
  const createLabMutation = useMutation({
    mutationFn: (data: z.infer<typeof laboratoireSchema>) =>
      apiRequest("POST", "/api/laboratoires", { ...data, idOrganisation: currentUser?.idOrganisation }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/laboratoires"] });
      setIsLabDialogOpen(false);
      labForm.reset();
      toast({ title: "Laboratoire créé avec succès" });
    },
    onError: () => toast({ title: "Erreur lors de la création", variant: "destructive" }),
  });

  const updateLabMutation = useMutation({
    mutationFn: (data: z.infer<typeof laboratoireSchema> & { id: string }) =>
      apiRequest("PATCH", `/api/laboratoires/${data.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/laboratoires"] });
      setIsLabDialogOpen(false);
      setEditingLab(null);
      labForm.reset();
      toast({ title: "Laboratoire modifié avec succès" });
    },
    onError: () => toast({ title: "Erreur lors de la modification", variant: "destructive" }),
  });

  const deleteLabMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest("DELETE", `/api/laboratoires/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/laboratoires"] });
      toast({ title: "Laboratoire supprimé" });
    },
    onError: () => toast({ title: "Erreur lors de la suppression", variant: "destructive" }),
  });

  // Handlers
  const openEditActivite = (activite: Activite) => {
    setEditingActivite(activite);
    activiteForm.reset({
      code: activite.code,
      description: activite.description || "",
      statut: activite.statut as "actif" | "inactif",
    });
    setIsActiviteDialogOpen(true);
  };

  const handleActiviteSubmit = (data: z.infer<typeof activiteSchema>) => {
    if (editingActivite) {
      updateActiviteMutation.mutate({ ...data, id: editingActivite.id });
    } else {
      createActiviteMutation.mutate(data);
    }
  };

  const openEditProgramme = (programme: ProgrammeCertification) => {
    setEditingProgramme(programme);
    programmeForm.reset({
      nom: programme.nom,
      description: programme.description || "",
      statut: programme.statut as "actif" | "inactif",
    });
    setIsProgrammeDialogOpen(true);
  };

  const openEditTypeNC = (type: TypeNonConformite) => {
    setEditingTypeNC(type);
    typeNCForm.reset({
      nom: type.nom,
      description: type.description || "",
      statut: type.statut as "actif" | "inactif",
    });
    setIsTypeNCDialogOpen(true);
  };

  const openEditLab = (lab: Laboratoire) => {
    setEditingLab(lab);
    labForm.reset({
      nom: lab.nom,
      adresse: lab.adresse || "",
      telephone: lab.telephone || "",
      email: lab.email || "",
      statut: lab.statut as "actif" | "inactif",
    });
    setIsLabDialogOpen(true);
  };

  const handleProgrammeSubmit = (data: z.infer<typeof programmeSchema>) => {
    if (editingProgramme) {
      updateProgrammeMutation.mutate({ ...data, id: editingProgramme.id });
    } else {
      createProgrammeMutation.mutate(data);
    }
  };

  const handleTypeNCSubmit = (data: z.infer<typeof typeNCSchema>) => {
    if (editingTypeNC) {
      updateTypeNCMutation.mutate({ ...data, id: editingTypeNC.id });
    } else {
      createTypeNCMutation.mutate(data);
    }
  };

  const handleLabSubmit = (data: z.infer<typeof laboratoireSchema>) => {
    if (editingLab) {
      updateLabMutation.mutate({ ...data, id: editingLab.id });
    } else {
      createLabMutation.mutate(data);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold mb-1">Références</h1>
        <p className="text-xs text-muted-foreground">
          Gérez les programmes de certification, types de non-conformité et laboratoires
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="activites" data-testid="tab-activites">
            <BookOpen className="w-4 h-4 mr-2" />
            Activités
          </TabsTrigger>
          <TabsTrigger value="programmes" data-testid="tab-programmes">
            <Award className="w-4 h-4 mr-2" />
            Programmes
          </TabsTrigger>
          <TabsTrigger value="types-nc" data-testid="tab-types-nc">
            <AlertTriangle className="w-4 h-4 mr-2" />
            Types NC
          </TabsTrigger>
          <TabsTrigger value="laboratoires" data-testid="tab-laboratoires">
            <FlaskConical className="w-4 h-4 mr-2" />
            Laboratoires
          </TabsTrigger>
        </TabsList>

        {/* Activités Tab */}
        <TabsContent value="activites">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center">
                    <BookOpen className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-base">Codes d'Activité</CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">
                      Codes utilisés pour identifier les types d'activités des opérateurs
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingActivite(null);
                    activiteForm.reset({ code: "", description: "", statut: "actif" });
                    setIsActiviteDialogOpen(true);
                  }}
                  data-testid="button-add-activite"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Ajouter
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingActivites ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : activitesData && activitesData.length > 0 ? (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-24">Code</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead className="w-24">Statut</TableHead>
                        <TableHead className="w-24">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activitesData.map((activite) => (
                        <TableRow key={activite.id} data-testid={`row-activite-${activite.id}`}>
                          <TableCell>
                            <Badge variant="outline" className="font-mono text-base px-3 py-1">
                              {activite.code}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">{activite.description || "-"}</TableCell>
                          <TableCell>
                            <Badge variant={activite.statut === "actif" ? "default" : "secondary"}>
                              {activite.statut}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button size="icon" variant="ghost" onClick={() => openEditActivite(activite)}>
                                <Pencil className="w-4 h-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="text-destructive"
                                onClick={() => deleteActiviteMutation.mutate(activite.id)}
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
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <BookOpen className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Aucune activité configurée</p>
                  <p className="text-sm">Cliquez sur "Ajouter" pour créer une activité</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Programmes de Certification Tab */}
        <TabsContent value="programmes">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-md bg-green-500/10 flex items-center justify-center">
                    <Award className="w-5 h-5 text-green-500" />
                  </div>
                  <div>
                    <CardTitle className="text-base">Programmes de Certification</CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">
                      Programmes utilisés pour les opérateurs
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingProgramme(null);
                    programmeForm.reset({ nom: "", description: "", statut: "actif" });
                    setIsProgrammeDialogOpen(true);
                  }}
                  data-testid="button-add-programme"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Ajouter
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingProgrammes ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : programmes && programmes.length > 0 ? (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nom</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead className="w-24">Statut</TableHead>
                        <TableHead className="w-24">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {programmes.map((prog) => (
                        <TableRow key={prog.id} data-testid={`row-programme-${prog.id}`}>
                          <TableCell className="font-medium">{prog.nom}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{prog.description || "-"}</TableCell>
                          <TableCell>
                            <Badge variant={prog.statut === "actif" ? "default" : "secondary"}>
                              {prog.statut}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button size="icon" variant="ghost" onClick={() => openEditProgramme(prog)}>
                                <Pencil className="w-4 h-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="text-destructive"
                                onClick={() => deleteProgrammeMutation.mutate(prog.id)}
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
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Award className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Aucun programme de certification</p>
                  <p className="text-xs">Cliquez sur "Ajouter" pour créer un programme</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Types de Non-Conformité Tab */}
        <TabsContent value="types-nc">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-md bg-orange-500/10 flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5 text-orange-500" />
                  </div>
                  <div>
                    <CardTitle className="text-base">Types de Non-Conformité</CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">
                      Types utilisés pour classifier les non-conformités
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingTypeNC(null);
                    typeNCForm.reset({ nom: "", description: "", statut: "actif" });
                    setIsTypeNCDialogOpen(true);
                  }}
                  data-testid="button-add-type-nc"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Ajouter
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingTypesNC ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : typesNC && typesNC.length > 0 ? (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nom</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead className="w-24">Statut</TableHead>
                        <TableHead className="w-24">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {typesNC.map((type) => (
                        <TableRow key={type.id} data-testid={`row-type-nc-${type.id}`}>
                          <TableCell className="font-medium">{type.nom}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{type.description || "-"}</TableCell>
                          <TableCell>
                            <Badge variant={type.statut === "actif" ? "default" : "secondary"}>
                              {type.statut}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button size="icon" variant="ghost" onClick={() => openEditTypeNC(type)}>
                                <Pencil className="w-4 h-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="text-destructive"
                                onClick={() => deleteTypeNCMutation.mutate(type.id)}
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
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <AlertTriangle className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Aucun type de non-conformité</p>
                  <p className="text-xs">Cliquez sur "Ajouter" pour créer un type</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Laboratoires Tab */}
        <TabsContent value="laboratoires">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-md bg-blue-500/10 flex items-center justify-center">
                    <FlaskConical className="w-5 h-5 text-blue-500" />
                  </div>
                  <div>
                    <CardTitle className="text-base">Laboratoires</CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">
                      Laboratoires utilisés pour les analyses d'échantillons
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingLab(null);
                    labForm.reset({ nom: "", adresse: "", telephone: "", email: "", statut: "actif" });
                    setIsLabDialogOpen(true);
                  }}
                  data-testid="button-add-laboratoire"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Ajouter
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingLabs ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : laboratoiresData && laboratoiresData.length > 0 ? (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nom</TableHead>
                        <TableHead>Adresse</TableHead>
                        <TableHead>Contact</TableHead>
                        <TableHead className="w-24">Statut</TableHead>
                        <TableHead className="w-24">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {laboratoiresData.map((lab) => (
                        <TableRow key={lab.id} data-testid={`row-laboratoire-${lab.id}`}>
                          <TableCell className="font-medium">{lab.nom}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{lab.adresse || "-"}</TableCell>
                          <TableCell className="text-sm">
                            {lab.telephone && <div>{lab.telephone}</div>}
                            {lab.email && <div className="text-muted-foreground">{lab.email}</div>}
                            {!lab.telephone && !lab.email && "-"}
                          </TableCell>
                          <TableCell>
                            <Badge variant={lab.statut === "actif" ? "default" : "secondary"}>
                              {lab.statut}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button size="icon" variant="ghost" onClick={() => openEditLab(lab)}>
                                <Pencil className="w-4 h-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="text-destructive"
                                onClick={() => deleteLabMutation.mutate(lab.id)}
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
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <FlaskConical className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Aucun laboratoire</p>
                  <p className="text-xs">Cliquez sur "Ajouter" pour créer un laboratoire</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Activité Dialog */}
      <Dialog open={isActiviteDialogOpen} onOpenChange={setIsActiviteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingActivite ? "Modifier l'activité" : "Nouvelle activité"}</DialogTitle>
            <DialogDescription>
              {editingActivite ? "Modifiez les informations de l'activité" : "Créez un nouveau code d'activité"}
            </DialogDescription>
          </DialogHeader>
          <Form {...activiteForm}>
            <form onSubmit={activiteForm.handleSubmit(handleActiviteSubmit)} className="space-y-4">
              <FormField
                control={activiteForm.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Code *</FormLabel>
                    <FormControl>
                      <Input placeholder="Ex: A" {...field} data-testid="input-activite-code" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={activiteForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Description de l'activité..." {...field} data-testid="input-activite-description" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={activiteForm.control}
                name="statut"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Statut</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-activite-statut">
                          <SelectValue />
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
                <Button type="button" variant="ghost" onClick={() => setIsActiviteDialogOpen(false)}>
                  Annuler
                </Button>
                <Button type="submit" disabled={createActiviteMutation.isPending || updateActiviteMutation.isPending}>
                  {editingActivite ? "Modifier" : "Créer"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Programme Dialog */}
      <Dialog open={isProgrammeDialogOpen} onOpenChange={setIsProgrammeDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingProgramme ? "Modifier le programme" : "Nouveau programme"}</DialogTitle>
            <DialogDescription>
              {editingProgramme ? "Modifiez les informations du programme" : "Créez un nouveau programme de certification"}
            </DialogDescription>
          </DialogHeader>
          <Form {...programmeForm}>
            <form onSubmit={programmeForm.handleSubmit(handleProgrammeSubmit)} className="space-y-4">
              <FormField
                control={programmeForm.control}
                name="nom"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nom *</FormLabel>
                    <FormControl>
                      <Input placeholder="Ex: BIO Maroc" {...field} data-testid="input-programme-nom" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={programmeForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Description du programme..." {...field} data-testid="input-programme-description" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={programmeForm.control}
                name="statut"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Statut</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-programme-statut">
                          <SelectValue />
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
                <Button type="button" variant="ghost" onClick={() => setIsProgrammeDialogOpen(false)}>
                  Annuler
                </Button>
                <Button type="submit" disabled={createProgrammeMutation.isPending || updateProgrammeMutation.isPending}>
                  {editingProgramme ? "Modifier" : "Créer"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Type NC Dialog */}
      <Dialog open={isTypeNCDialogOpen} onOpenChange={setIsTypeNCDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingTypeNC ? "Modifier le type" : "Nouveau type"}</DialogTitle>
            <DialogDescription>
              {editingTypeNC ? "Modifiez les informations du type" : "Créez un nouveau type de non-conformité"}
            </DialogDescription>
          </DialogHeader>
          <Form {...typeNCForm}>
            <form onSubmit={typeNCForm.handleSubmit(handleTypeNCSubmit)} className="space-y-4">
              <FormField
                control={typeNCForm.control}
                name="nom"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nom *</FormLabel>
                    <FormControl>
                      <Input placeholder="Ex: Non-conformité majeure" {...field} data-testid="input-type-nc-nom" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={typeNCForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Description du type..." {...field} data-testid="input-type-nc-description" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={typeNCForm.control}
                name="statut"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Statut</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-type-nc-statut">
                          <SelectValue />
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
                <Button type="button" variant="ghost" onClick={() => setIsTypeNCDialogOpen(false)}>
                  Annuler
                </Button>
                <Button type="submit" disabled={createTypeNCMutation.isPending || updateTypeNCMutation.isPending}>
                  {editingTypeNC ? "Modifier" : "Créer"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Laboratoire Dialog */}
      <Dialog open={isLabDialogOpen} onOpenChange={setIsLabDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingLab ? "Modifier le laboratoire" : "Nouveau laboratoire"}</DialogTitle>
            <DialogDescription>
              {editingLab ? "Modifiez les informations du laboratoire" : "Créez un nouveau laboratoire"}
            </DialogDescription>
          </DialogHeader>
          <Form {...labForm}>
            <form onSubmit={labForm.handleSubmit(handleLabSubmit)} className="space-y-4">
              <FormField
                control={labForm.control}
                name="nom"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nom *</FormLabel>
                    <FormControl>
                      <Input placeholder="Ex: AGQ Maroc" {...field} data-testid="input-laboratoire-nom" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={labForm.control}
                name="adresse"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Adresse</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Adresse du laboratoire..." {...field} data-testid="input-laboratoire-adresse" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={labForm.control}
                  name="telephone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Téléphone</FormLabel>
                      <FormControl>
                        <Input placeholder="+212 5XX XX XX XX" {...field} data-testid="input-laboratoire-telephone" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={labForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="contact@lab.com" {...field} data-testid="input-laboratoire-email" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={labForm.control}
                name="statut"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Statut</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-laboratoire-statut">
                          <SelectValue />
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
                <Button type="button" variant="ghost" onClick={() => setIsLabDialogOpen(false)}>
                  Annuler
                </Button>
                <Button type="submit" disabled={createLabMutation.isPending || updateLabMutation.isPending}>
                  {editingLab ? "Modifier" : "Créer"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
