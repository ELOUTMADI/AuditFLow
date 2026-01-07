import { useState } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { ClipboardCheck, MapPin, Shield, Users, Lock, Mail } from "lucide-react";

const loginSchema = z.object({
  email: z.string().email("Email invalide"),
  password: z.string().min(1, "Mot de passe requis"),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function Login() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(data: LoginFormData) {
    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });

      const result = await response.json();

      if (!response.ok) {
        toast({
          variant: "destructive",
          title: "Erreur de connexion",
          description: result.message || "Email ou mot de passe incorrect",
        });
        return;
      }

      queryClient.setQueryData(["/api/auth/user"], result.user);

      toast({
        title: "Connexion réussie",
        description: `Bienvenue ${result.user.firstName} !`,
      });

      if (result.user.role === "admin" || result.user.role === "super_admin") {
        setLocation("/admin");
      } else if (result.user.role === "reviewer") {
        setLocation("/reviewer");
      } else {
        setLocation("/auditeur");
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Erreur",
        description: "Une erreur est survenue lors de la connexion",
      });
    } finally {
      setIsLoading(false);
    }
  }

  const features = [
    {
      icon: ClipboardCheck,
      title: "Gestion complète des audits",
      description: "Planifiez, exécutez et validez vos audits terrain",
    },
    {
      icon: MapPin,
      title: "Suivi GPS en temps réel",
      description: "Localisez vos auditeurs et suivez leurs déplacements",
    },
    {
      icon: Users,
      title: "Multi-opérateurs",
      description: "Gérez plusieurs clients et sites d'audit",
    },
    {
      icon: Shield,
      title: "Sécurité renforcée",
      description: "Isolation multi-tenant et données protégées",
    },
  ];

  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:flex lg:w-1/2 bg-primary relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary/90 to-primary/80" />
        
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-20 left-10 w-72 h-72 bg-white rounded-full blur-3xl" />
          <div className="absolute bottom-20 right-10 w-96 h-96 bg-white rounded-full blur-3xl" />
        </div>

        <div className="relative z-10 flex flex-col justify-center px-12 xl:px-16 text-primary-foreground">
          <div className="mb-12">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                <ClipboardCheck className="w-7 h-7 text-white" />
              </div>
              <h1 className="text-3xl font-bold">AuditPro</h1>
            </div>
            <p className="text-xl font-medium text-white/90 mb-2">
              Plateforme de gestion d'audits terrain
            </p>
            <p className="text-white/70 text-lg">
              Solution professionnelle pour la gestion complète du cycle de vie de vos audits
            </p>
          </div>

          <div className="space-y-6">
            {features.map((feature, index) => (
              <div key={index} className="flex items-start gap-4">
                <div className="w-10 h-10 bg-white/10 rounded-lg flex items-center justify-center shrink-0">
                  <feature.icon className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold text-white">{feature.title}</h3>
                  <p className="text-white/70 text-sm">{feature.description}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-12 pt-8 border-t border-white/20">
            <p className="text-white/60 text-sm">
              Besoin d'aide ? Contactez le support technique
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 sm:p-8 bg-muted/30">
        <div className="w-full max-w-md">
          <div className="lg:hidden text-center mb-8">
            <div className="flex items-center justify-center gap-3 mb-4">
              <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center">
                <ClipboardCheck className="w-6 h-6 text-primary-foreground" />
              </div>
              <h1 className="text-2xl font-bold">AuditPro</h1>
            </div>
            <p className="text-muted-foreground">
              Gestion d'audits terrain
            </p>
          </div>

          <Card className="border-0 shadow-xl">
            <CardContent className="p-8">
              <div className="text-center mb-8">
                <h2 className="text-2xl font-bold mb-2">Connexion</h2>
                <p className="text-muted-foreground">
                  Accédez à votre espace de travail
                </p>
              </div>

              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium">
                          Adresse email
                        </FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                            <Input
                              data-testid="input-email"
                              placeholder="votre@email.com"
                              type="email"
                              autoComplete="email"
                              className="pl-10"
                              {...field}
                            />
                          </div>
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
                        <FormLabel className="text-sm font-medium">
                          Mot de passe
                        </FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                            <Input
                              data-testid="input-password"
                              placeholder="Entrez votre mot de passe"
                              type="password"
                              autoComplete="current-password"
                              className="pl-10"
                              {...field}
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button
                    data-testid="button-submit"
                    type="submit"
                    size="lg"
                    className="w-full"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <span className="flex items-center gap-2">
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Connexion en cours...
                      </span>
                    ) : (
                      "Se connecter"
                    )}
                  </Button>
                </form>
              </Form>

              <div className="mt-6 pt-6 border-t">
                <p className="text-center text-sm text-muted-foreground">
                  Problème de connexion ?{" "}
                  <button 
                    type="button"
                    className="text-primary hover:underline font-medium"
                    onClick={() => toast({
                      title: "Support",
                      description: "Contactez votre administrateur pour réinitialiser votre mot de passe.",
                    })}
                    data-testid="link-forgot-password"
                  >
                    Contacter le support
                  </button>
                </p>
              </div>
            </CardContent>
          </Card>

          <p className="text-center text-xs text-muted-foreground mt-6">
            En vous connectant, vous acceptez les conditions d'utilisation
          </p>
        </div>
      </div>
    </div>
  );
}
