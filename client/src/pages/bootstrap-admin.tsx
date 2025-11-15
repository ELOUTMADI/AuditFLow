import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ShieldCheck, AlertCircle, CheckCircle2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function BootstrapAdminPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [success, setSuccess] = useState(false);

  const bootstrapMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/auth/bootstrap-admin");
      return res;
    },
    onSuccess: () => {
      setSuccess(true);
      toast({
        title: "Promotion réussie !",
        description: "Vous êtes maintenant administrateur. Rechargement de la page...",
      });
      setTimeout(() => {
        window.location.href = "/";
      }, 2000);
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de devenir administrateur",
        variant: "destructive",
      });
    },
  });

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <Card className="max-w-2xl w-full">
        <CardHeader>
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-8 w-8 text-primary" />
            <div>
              <CardTitle className="text-2xl">Configuration Administrateur</CardTitle>
              <CardDescription>
                Promouvoir votre compte en administrateur
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {success ? (
            <Alert className="border-green-500 bg-green-50 dark:bg-green-950">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-800 dark:text-green-200">
                Vous êtes maintenant administrateur ! Redirection en cours...
              </AlertDescription>
            </Alert>
          ) : (
            <>
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  Pour devenir administrateur, votre email doit être ajouté à la liste blanche.
                </AlertDescription>
              </Alert>

              <div className="space-y-4">
                <div>
                  <h3 className="font-semibold mb-2">Étape 1 : Configurer la variable d'environnement</h3>
                  <div className="bg-muted p-4 rounded-lg space-y-2 text-sm">
                    <p>1. Dans Replit, regardez dans le panneau de gauche</p>
                    <p>2. Cherchez une icône qui ressemble à un cadenas ou une clé 🔒</p>
                    <p>3. Ou cherchez "Secrets" dans les outils</p>
                    <p>4. Ajoutez un nouveau secret :</p>
                    <div className="ml-4 mt-2 p-3 bg-background rounded border">
                      <p className="font-mono">
                        <strong>Nom :</strong> ADMIN_EMAILS
                      </p>
                      <p className="font-mono">
                        <strong>Valeur :</strong> votre-email@exemple.com
                      </p>
                    </div>
                    <p className="mt-2 text-muted-foreground">
                      💡 Si vous ne trouvez pas "Secrets", vous pouvez aussi définir cette variable directement dans un fichier .env
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold mb-2">Étape 2 : Se promouvoir administrateur</h3>
                  <p className="text-sm text-muted-foreground mb-3">
                    Une fois la variable configurée, cliquez sur le bouton ci-dessous :
                  </p>
                  <Button
                    onClick={() => bootstrapMutation.mutate()}
                    disabled={bootstrapMutation.isPending}
                    size="lg"
                    className="w-full"
                    data-testid="button-bootstrap-admin"
                  >
                    {bootstrapMutation.isPending ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                        Promotion en cours...
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="mr-2 h-5 w-5" />
                        Devenir administrateur
                      </>
                    )}
                  </Button>
                </div>

                <Alert variant="default" className="bg-blue-50 dark:bg-blue-950 border-blue-200">
                  <AlertDescription className="text-sm">
                    <strong>Alternative rapide :</strong> Vous pouvez aussi ouvrir la console du navigateur (F12) 
                    et exécuter cette commande :
                    <pre className="mt-2 p-2 bg-background rounded text-xs overflow-x-auto">
{`fetch('/api/auth/bootstrap-admin', {
  method: 'POST'
}).then(r => r.json()).then(console.log)`}
                    </pre>
                  </AlertDescription>
                </Alert>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
