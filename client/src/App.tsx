import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { useAuth } from "@/hooks/useAuth";
import { useGPSRehydration } from "@/hooks/use-gps-rehydration";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/landing";
import Login from "@/pages/login";
import BootstrapAdminPage from "@/pages/bootstrap-admin";
import AdminDashboard from "@/pages/admin/dashboard";
import AuditeursPage from "@/pages/admin/auditeurs";
import OperateursPage from "@/pages/admin/operateurs";
import AuditsPage from "@/pages/admin/audits";
import CartePage from "@/pages/admin/carte";
import KilometragesPage from "@/pages/admin/kilometrages";
import ReferencesPage from "@/pages/admin/references";
import ReviewsPage from "@/pages/admin/reviews";
import ReviewersPage from "@/pages/admin/reviewers";
import ReviewerReviewsPage from "@/pages/reviewer/reviews";
import AuditeurHomePage from "@/pages/auditeur/home";
import AuditDetailsPage from "@/pages/auditeur/audit-details";
import AuditExecutionPage from "@/pages/auditeur/audit-execution";
import AuditeurProfilePage from "@/pages/auditeur/profile";

function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppSidebar />
      <div className="flex flex-col flex-1 overflow-hidden">
        <header className="flex items-center justify-between p-4 border-b bg-background">
          <SidebarTrigger data-testid="button-sidebar-toggle" />
        </header>
        <main className="flex-1 overflow-auto p-6">{children}</main>
      </div>
    </>
  );
}

function AdminRoutes() {
  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <SidebarProvider style={style as React.CSSProperties}>
      <div className="flex h-screen w-full">
        <Switch>
          <Route path="/" component={() => <AdminLayout><AdminDashboard /></AdminLayout>} />
          <Route path="/admin" component={() => <AdminLayout><AdminDashboard /></AdminLayout>} />
          <Route path="/admin/auditeurs" component={() => <AdminLayout><AuditeursPage /></AdminLayout>} />
          <Route path="/admin/operateurs" component={() => <AdminLayout><OperateursPage /></AdminLayout>} />
          <Route path="/admin/audits" component={() => <AdminLayout><AuditsPage /></AdminLayout>} />
          <Route path="/admin/carte" component={() => <AdminLayout><CartePage /></AdminLayout>} />
          <Route path="/admin/kilometrages" component={() => <AdminLayout><KilometragesPage /></AdminLayout>} />
          <Route path="/admin/reviews" component={() => <AdminLayout><ReviewsPage /></AdminLayout>} />
          <Route path="/admin/reviewers" component={() => <AdminLayout><ReviewersPage /></AdminLayout>} />
          <Route path="/admin/references" component={() => <AdminLayout><ReferencesPage /></AdminLayout>} />
          <Route component={NotFound} />
        </Switch>
      </div>
    </SidebarProvider>
  );
}

function AuditeurRoutes() {
  return (
    <Switch>
      <Route path="/" component={AuditeurHomePage} />
      <Route path="/auditeur" component={AuditeurHomePage} />
      <Route path="/auditeur/audit/:id" component={AuditDetailsPage} />
      <Route path="/auditeur/audit/:id/execution" component={AuditExecutionPage} />
      <Route path="/auditeur/profile" component={AuditeurProfilePage} />
      <Route path="/bootstrap-admin" component={BootstrapAdminPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function ReviewerRoutes() {
  return (
    <Switch>
      <Route path="/" component={ReviewerReviewsPage} />
      <Route path="/reviewer" component={ReviewerReviewsPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function Router() {
  const { isAuthenticated, isLoading, isAdmin, isReviewer } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Switch>
        <Route path="/" component={Landing} />
        <Route path="/login" component={Login} />
        <Route path="/bootstrap-admin" component={BootstrapAdminPage} />
        <Route component={Landing} />
      </Switch>
    );
  }

  if (isAdmin) {
    return <AdminRoutes />;
  }

  if (isReviewer) {
    return <ReviewerRoutes />;
  }

  return <AuditeurRoutes />;
}

export default function App() {
  useGPSRehydration();

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Router />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
