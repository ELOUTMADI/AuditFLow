import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Users,
  Building2,
  ClipboardList,
  Map,
  TrendingUp,
  BookOpen,
  LogOut,
  Clock,
  UserCheck,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { queryClient } from "@/lib/queryClient";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import type { Organisation } from "@shared/schema";

const adminMenuItems = [
  {
    title: "Tableau de bord",
    url: "/admin",
    icon: LayoutDashboard,
  },
  {
    title: "Auditeurs",
    url: "/admin/auditeurs",
    icon: Users,
  },
  {
    title: "Opérateurs",
    url: "/admin/operateurs",
    icon: Building2,
  },
  {
    title: "Audits",
    url: "/admin/audits",
    icon: ClipboardList,
  },
  {
    title: "Carte en direct",
    url: "/admin/carte",
    icon: Map,
  },
  {
    title: "Kilométrages",
    url: "/admin/kilometrages",
    icon: TrendingUp,
  },
  {
    title: "Suivi Délais",
    url: "/admin/reviews",
    icon: Clock,
  },
  {
    title: "Reviewers",
    url: "/admin/reviewers",
    icon: UserCheck,
  },
  {
    title: "Références",
    url: "/admin/references",
    icon: BookOpen,
  },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { user } = useAuth();

  const { data: organisation, isLoading: isLoadingOrg } = useQuery<Organisation>({
    queryKey: ["/api/auth/organisation"],
    enabled: !!user,
  });

  const initials = user?.firstName && user?.lastName
    ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase()
    : user?.email?.[0]?.toUpperCase() || "U";

  return (
    <Sidebar>
      <SidebarHeader className="p-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary rounded-md flex items-center justify-center">
            <ClipboardList className="w-5 h-5 text-primary-foreground" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-semibold">Audit Manager</h2>
            {isLoadingOrg ? (
              <Skeleton className="h-4 w-32 mt-0.5" />
            ) : organisation ? (
              <p className="text-xs text-muted-foreground truncate" data-testid="text-organisation-name">
                {organisation.nom}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">Gestion d'audits</p>
            )}
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {adminMenuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={location === item.url}
                    data-testid={`nav-${item.title.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    <Link href={item.url}>
                      <item.icon className="w-4 h-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-4">
        <div className="flex items-center gap-3 p-3 rounded-md bg-sidebar-accent">
          <Avatar className="w-8 h-8">
            <AvatarImage src={user?.profileImageUrl || undefined} />
            <AvatarFallback className="text-xs">{initials}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">
              {user?.firstName} {user?.lastName}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {user?.role === "admin" || user?.role === "super_admin" ? "Administrateur" : "Auditeur"}
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          className="w-full justify-start"
          onClick={async () => {
            try {
              await fetch("/api/auth/logout", { method: "POST" });
            } catch (error) {
              console.error("Logout error:", error);
            } finally {
              queryClient.removeQueries({ queryKey: ["/api/auth/user"] });
              queryClient.clear();
              window.location.href = "/login";
            }
          }}
          data-testid="button-logout"
        >
          <LogOut className="w-4 h-4 mr-2" />
          Déconnexion
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
