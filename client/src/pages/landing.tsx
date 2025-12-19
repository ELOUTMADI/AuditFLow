import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { 
  ClipboardCheck, 
  MapPin, 
  Camera, 
  BarChart3, 
  Shield, 
  Users, 
  CheckCircle2,
  ArrowRight,
  Building2,
  Smartphone
} from "lucide-react";

export default function Landing() {
  const features = [
    {
      icon: ClipboardCheck,
      title: "Gestion Complète du Cycle",
      description: "Planifiez, assignez et validez vos audits terrain depuis une interface centralisée. Suivez chaque étape du processus.",
    },
    {
      icon: MapPin,
      title: "Suivi GPS Temps Réel",
      description: "Localisez vos auditeurs en direct sur une carte interactive. Historique complet des déplacements.",
    },
    {
      icon: Camera,
      title: "Photos Géolocalisées",
      description: "Collectez jusqu'à 10 photos par audit avec validation automatique des coordonnées GPS.",
    },
    {
      icon: BarChart3,
      title: "Rapports & Analytiques",
      description: "Tableaux de bord détaillés, suivi des kilométrages et indicateurs de performance.",
    },
    {
      icon: Shield,
      title: "Sécurité Multi-Tenant",
      description: "Isolation complète des données par organisation. Contrôle d'accès basé sur les rôles.",
    },
    {
      icon: Users,
      title: "Gestion des Équipes",
      description: "Administrez vos auditeurs, opérateurs et sites d'audit en toute simplicité.",
    },
  ];

  const benefits = [
    "Réduction du temps de gestion administrative",
    "Traçabilité complète des interventions",
    "Validation automatique des données terrain",
    "Rapports générés en temps réel",
    "Interface mobile optimisée pour les auditeurs",
    "Conformité et documentation centralisée",
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-primary rounded-lg flex items-center justify-center">
              <ClipboardCheck className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="font-bold text-xl">AuditPro</span>
          </div>
          <Button asChild data-testid="button-header-login">
            <Link href="/login">Connexion</Link>
          </Button>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/5" />
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
        
        <div className="container mx-auto px-4 py-20 md:py-32 relative">
          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-full text-sm font-medium mb-6">
              <Shield className="w-4 h-4" />
              Solution professionnelle d'audit terrain
            </div>
            
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold mb-6 tracking-tight leading-tight">
              Gérez vos audits terrain avec{" "}
              <span className="text-primary">précision</span> et{" "}
              <span className="text-primary">efficacité</span>
            </h1>
            
            <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto">
              Plateforme complète pour la gestion du cycle de vie de vos audits : 
              planification, exécution terrain avec GPS, collecte de photos géolocalisées 
              et validation en temps réel.
            </p>
            
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button
                asChild
                size="lg"
                data-testid="button-hero-login"
              >
                <Link href="/login">
                  Accéder à la plateforme
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center mb-14">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Fonctionnalités Complètes
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Tout ce dont vous avez besoin pour gérer efficacement vos audits terrain
            </p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <Card key={index} className="hover-elevate border-0 shadow-sm bg-card">
                <CardContent className="p-6">
                  <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center mb-4">
                    <feature.icon className="w-6 h-6 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">{feature.title}</h3>
                  <p className="text-muted-foreground">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold mb-6">
                Une solution pour chaque rôle
              </h2>
              <p className="text-lg text-muted-foreground mb-8">
                Interface adaptée aux besoins spécifiques de chaque utilisateur, 
                du gestionnaire au terrain.
              </p>
              
              <div className="space-y-6">
                <div className="flex gap-4">
                  <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center shrink-0">
                    <Building2 className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg mb-1">Administrateurs</h3>
                    <p className="text-muted-foreground">
                      Tableau de bord complet, gestion des équipes, suivi en temps réel 
                      et rapports détaillés depuis le bureau.
                    </p>
                  </div>
                </div>
                
                <div className="flex gap-4">
                  <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center shrink-0">
                    <Smartphone className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg mb-1">Auditeurs Terrain</h3>
                    <p className="text-muted-foreground">
                      Interface mobile optimisée pour la saisie rapide, la capture 
                      de photos et le suivi GPS automatique.
                    </p>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="bg-muted/50 rounded-2xl p-8">
              <h3 className="font-semibold text-xl mb-6">Avantages clés</h3>
              <div className="grid gap-4">
                {benefits.map((benefit, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                    <span>{benefit}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 bg-primary text-primary-foreground">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Prêt à optimiser vos audits ?
          </h2>
          <p className="text-lg text-primary-foreground/80 mb-8 max-w-2xl mx-auto">
            Connectez-vous pour accéder à votre espace de gestion d'audits
          </p>
          <Button
            asChild
            size="lg"
            variant="secondary"
            data-testid="button-cta-login"
          >
            <Link href="/login">
              Se connecter maintenant
              <ArrowRight className="w-4 h-4 ml-2" />
            </Link>
          </Button>
        </div>
      </section>

      <footer className="border-t py-12">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <ClipboardCheck className="w-4 h-4 text-primary-foreground" />
              </div>
              <span className="font-semibold">AuditPro</span>
            </div>
            <p className="text-sm text-muted-foreground">
              © {new Date().getFullYear()} AuditPro. Gestion professionnelle d'audits terrain.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
