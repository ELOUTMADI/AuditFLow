import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ClipboardList, Map, Camera, TrendingUp } from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <div className="relative bg-gradient-to-br from-primary/10 via-background to-background">
        <div className="container mx-auto px-4 py-20">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl md:text-5xl font-bold mb-6 tracking-tight">
              Gestion d'Audits Professionnelle
            </h1>
            <p className="text-xl text-muted-foreground mb-8">
              Gérez l'ensemble du cycle de vie de vos audits, du terrain à la validation, avec suivi GPS en temps réel et collecte de données géolocalisées.
            </p>
            <Button
              size="lg"
              onClick={() => {
                window.location.href = "/api/login";
              }}
              data-testid="button-login"
              className="text-base px-8"
            >
              Se connecter
            </Button>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="container mx-auto px-4 py-16">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="hover-elevate">
            <CardHeader className="pb-4">
              <div className="w-12 h-12 bg-primary/10 rounded-md flex items-center justify-center mb-4">
                <ClipboardList className="w-6 h-6 text-primary" />
              </div>
              <CardTitle className="text-lg">Gestion Complète</CardTitle>
              <CardDescription>
                Créez, assignez et suivez tous vos audits depuis une interface unique
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="hover-elevate">
            <CardHeader className="pb-4">
              <div className="w-12 h-12 bg-primary/10 rounded-md flex items-center justify-center mb-4">
                <Map className="w-6 h-6 text-primary" />
              </div>
              <CardTitle className="text-lg">Suivi Temps Réel</CardTitle>
              <CardDescription>
                Localisez vos auditeurs en direct sur une carte interactive
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="hover-elevate">
            <CardHeader className="pb-4">
              <div className="w-12 h-12 bg-primary/10 rounded-md flex items-center justify-center mb-4">
                <Camera className="w-6 h-6 text-primary" />
              </div>
              <CardTitle className="text-lg">Photos Géolocalisées</CardTitle>
              <CardDescription>
                Collectez jusqu'à 10 photos JPEG par audit avec coordonnées GPS
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="hover-elevate">
            <CardHeader className="pb-4">
              <div className="w-12 h-12 bg-primary/10 rounded-md flex items-center justify-center mb-4">
                <TrendingUp className="w-6 h-6 text-primary" />
              </div>
              <CardTitle className="text-lg">Analytiques Détaillés</CardTitle>
              <CardDescription>
                Suivez les kilométrages et performances de vos auditeurs
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </div>

      {/* Footer */}
      <div className="border-t">
        <div className="container mx-auto px-4 py-8">
          <p className="text-center text-sm text-muted-foreground">
            © 2024 Audit Manager. Gestion professionnelle d'audits terrain.
          </p>
        </div>
      </div>
    </div>
  );
}
