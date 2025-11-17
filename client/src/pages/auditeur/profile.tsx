import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LogOut, User, Mail, Shield, ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { MobileNav } from "@/components/auditeur/mobile-nav";
import { Link } from "wouter";
import { queryClient } from "@/lib/queryClient";

export default function AuditeurProfilePage() {
  const { user } = useAuth();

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

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="container mx-auto px-4 py-4 md:py-6 max-w-3xl">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-4">
            <Link href="/auditeur">
              <Button variant="ghost" size="icon" data-testid="button-back">
                <ArrowLeft className="w-5 h-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl md:text-3xl font-semibold">
                Profil
              </h1>
            </div>
          </div>
          <p className="text-sm md:text-base text-muted-foreground pl-14">
            Gérez vos informations personnelles
          </p>
        </div>

        {/* User Info */}
        <Card className="mb-4 md:mb-6">
          <CardHeader className="p-4 md:p-6">
            <CardTitle className="text-base md:text-lg flex items-center gap-2">
              <User className="w-5 h-5" />
              Informations personnelles
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0 md:p-6 md:pt-0 space-y-4">
            <div className="space-y-3">
              <div>
                <label className="text-xs md:text-sm font-medium text-muted-foreground">
                  Nom complet
                </label>
                <p className="text-sm md:text-base font-medium mt-1">
                  {user?.firstName} {user?.lastName}
                </p>
              </div>

              <div>
                <label className="text-xs md:text-sm font-medium text-muted-foreground flex items-center gap-1">
                  <Mail className="w-3 h-3" />
                  Email
                </label>
                <p className="text-sm md:text-base font-mono mt-1 truncate">
                  {user?.email}
                </p>
              </div>

              <div>
                <label className="text-xs md:text-sm font-medium text-muted-foreground flex items-center gap-1">
                  <Shield className="w-3 h-3" />
                  Rôle
                </label>
                <p className="text-sm md:text-base font-medium mt-1 capitalize">
                  {user?.role === "auditeur" ? "Auditeur" : user?.role}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <Card className="mb-4">
          <CardHeader className="p-4 md:p-6">
            <CardTitle className="text-base md:text-lg">Actions</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0 md:p-6 md:pt-0 space-y-3">
            {user?.role === "auditeur" && (
              <Link href="/bootstrap-admin">
                <Button 
                  variant="outline" 
                  className="w-full justify-start"
                  data-testid="button-become-admin"
                >
                  <Shield className="w-4 h-4 mr-2" />
                  Devenir administrateur
                </Button>
              </Link>
            )}
            
            <Button
              variant="destructive"
              className="w-full justify-start"
              onClick={handleLogout}
              data-testid="button-logout"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Se déconnecter
            </Button>
          </CardContent>
        </Card>
      </div>

      <MobileNav />
    </div>
  );
}
