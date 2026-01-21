import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  LogOut, 
  Mail, 
  Phone, 
  MapPin, 
  Shield, 
  Calendar,
  Building2,
  User,
  ChevronRight
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { MobileNav } from "@/components/auditeur/mobile-nav";
import { useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface AuditeurProfile {
  id: string;
  code: string;
  nom: string;
  prenom: string;
  adresse: string;
  telephone: string;
  courriel: string;
  imageUrl?: string;
  statut: string;
  createdAt: string;
}

export default function AuditeurProfilePage() {
  const { user } = useAuth();

  const { data: auditeurProfile } = useQuery<AuditeurProfile>({
    queryKey: ["/api/auditeurs/me"],
    enabled: !!user,
  });

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      queryClient.removeQueries({ queryKey: ["/api/auth/user"] });
      queryClient.clear();
      window.location.href = "/login";
    }
  };

  const getInitials = () => {
    if (auditeurProfile) {
      return `${auditeurProfile.prenom?.[0] || ''}${auditeurProfile.nom?.[0] || ''}`.toUpperCase();
    }
    if (user) {
      return `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase();
    }
    return 'AU';
  };

  const getFullName = () => {
    if (auditeurProfile) {
      return `${auditeurProfile.prenom} ${auditeurProfile.nom}`;
    }
    return `${user?.firstName || ''} ${user?.lastName || ''}`;
  };

  const memberSince = auditeurProfile?.createdAt 
    ? format(new Date(auditeurProfile.createdAt), 'MMMM yyyy', { locale: fr })
    : null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-muted/50 to-background pb-24">
      <div className="bg-gradient-to-br from-primary/90 via-primary to-primary/80 text-primary-foreground">
        <div className="container mx-auto px-4 pt-8 pb-20 max-w-lg">
          <div className="flex flex-col items-center text-center">
            <Avatar className="w-24 h-24 border-4 border-white/20 shadow-xl mb-4">
              <AvatarImage src={auditeurProfile?.imageUrl || user?.profileImageUrl || undefined} />
              <AvatarFallback className="text-2xl font-bold bg-white/20 text-white">
                {getInitials()}
              </AvatarFallback>
            </Avatar>
            
            <h1 className="text-2xl font-bold mb-1">
              {getFullName()}
            </h1>
            
            <div className="flex items-center gap-2 mb-3">
              <Badge variant="secondary" className="bg-white/20 text-white border-0 hover:bg-white/30">
                <Shield className="w-3 h-3 mr-1" />
                Auditeur
              </Badge>
              {auditeurProfile?.code && (
                <Badge variant="secondary" className="bg-white/20 text-white border-0 hover:bg-white/30">
                  {auditeurProfile.code}
                </Badge>
              )}
            </div>

            {memberSince && (
              <p className="text-sm text-white/70 flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                Membre depuis {memberSince}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 -mt-12 max-w-lg">
        <Card className="shadow-lg border-0 mb-4">
          <CardContent className="p-0">
            <div className="p-4 border-b">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Informations de contact
              </h2>
            </div>

            <div className="divide-y">
              <div className="flex items-center gap-4 p-4">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Mail className="w-5 h-5 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">Email</p>
                  <p className="text-sm font-medium truncate">
                    {auditeurProfile?.courriel || user?.email}
                  </p>
                </div>
              </div>

              {auditeurProfile?.telephone && (
                <div className="flex items-center gap-4 p-4">
                  <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center flex-shrink-0">
                    <Phone className="w-5 h-5 text-green-600 dark:text-green-400" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted-foreground">Telephone</p>
                    <p className="text-sm font-medium">{auditeurProfile.telephone}</p>
                  </div>
                </div>
              )}

              {auditeurProfile?.adresse && (
                <div className="flex items-center gap-4 p-4">
                  <div className="w-10 h-10 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center flex-shrink-0">
                    <MapPin className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted-foreground">Adresse</p>
                    <p className="text-sm font-medium">{auditeurProfile.adresse}</p>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-lg border-0 mb-4">
          <CardContent className="p-0">
            <div className="p-4 border-b">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Compte
              </h2>
            </div>

            <div className="divide-y">
              <div className="flex items-center gap-4 p-4">
                <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                  <User className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">Role</p>
                  <p className="text-sm font-medium capitalize">
                    {user?.role === "auditeur" ? "Auditeur terrain" : user?.role}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 p-4">
                <div className="w-10 h-10 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center flex-shrink-0">
                  <Building2 className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">Statut</p>
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-green-500"></span>
                    <p className="text-sm font-medium">
                      {auditeurProfile?.statut === "actif" ? "Actif" : "Inactif"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-lg border-0 overflow-hidden">
          <CardContent className="p-0">
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-between p-4 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
              data-testid="button-logout"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                  <LogOut className="w-5 h-5" />
                </div>
                <span className="font-medium">Se deconnecter</span>
              </div>
              <ChevronRight className="w-5 h-5" />
            </button>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground mt-6">
          Version 1.0.0
        </p>
      </div>

      <MobileNav />
    </div>
  );
}
