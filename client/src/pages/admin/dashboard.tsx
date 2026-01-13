import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ClipboardList, CheckCircle2, Clock, AlertCircle, Users, Building2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

type DashboardStats = {
  newOperator: number;
  variation: number;
  phaseDeSurveillance: number;
  investigation: number;
  enRetard: number;
  auditeursActifs: number;
  operateursTotal: number;
};

export default function AdminDashboard() {
  const { data: stats, isLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/admin/stats"],
  });

  const statCards = [
    {
      title: "New Operator",
      value: stats?.newOperator || 0,
      icon: ClipboardList,
      color: "text-blue-600",
      bg: "bg-blue-50 dark:bg-blue-950",
    },
    {
      title: "Variation",
      value: stats?.variation || 0,
      icon: Clock,
      color: "text-amber-600",
      bg: "bg-amber-50 dark:bg-amber-950",
    },
    {
      title: "Phase de Surveillance",
      value: stats?.phaseDeSurveillance || 0,
      icon: CheckCircle2,
      color: "text-green-600",
      bg: "bg-green-50 dark:bg-green-950",
    },
    {
      title: "Investigation",
      value: stats?.investigation || 0,
      icon: AlertCircle,
      color: "text-purple-600",
      bg: "bg-purple-50 dark:bg-purple-950",
    },
    {
      title: "En Retard",
      value: stats?.enRetard || 0,
      icon: AlertCircle,
      color: "text-red-600",
      bg: "bg-red-50 dark:bg-red-950",
    },
    {
      title: "Auditeurs Actifs",
      value: stats?.auditeursActifs || 0,
      icon: Users,
      color: "text-cyan-600",
      bg: "bg-cyan-50 dark:bg-cyan-950",
    },
    {
      title: "Opérateurs Total",
      value: stats?.operateursTotal || 0,
      icon: Building2,
      color: "text-indigo-600",
      bg: "bg-indigo-50 dark:bg-indigo-950",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold mb-1">Tableau de bord</h1>
        <p className="text-xs text-muted-foreground">
          Vue d'ensemble de vos audits et activités
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {statCards.map((stat) => (
          <Card key={stat.title} className="hover-elevate" data-testid={`stat-${stat.title.toLowerCase().replace(/\s+/g, '-')}`}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.title}
              </CardTitle>
              <div className={`w-10 h-10 rounded-md ${stat.bg} flex items-center justify-center`}>
                <stat.icon className={`w-5 h-5 ${stat.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <div className="text-2xl font-bold">{stat.value}</div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle>Activité Récente</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-muted-foreground">
            Les audits récents et mises à jour apparaîtront ici
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
