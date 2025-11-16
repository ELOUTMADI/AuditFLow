import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, Calendar } from "lucide-react";
import type { KilometrageAuditeur, Auditeur } from "@shared/schema";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function KilometragesPage() {
  const [selectedAuditeur, setSelectedAuditeur] = useState<string>("tous");
  const [selectedPeriod, setSelectedPeriod] = useState<string>("mois");

  const { data: kilometrages, isLoading } = useQuery<KilometrageAuditeur[]>({
    queryKey: ["/api/kilometrages", selectedAuditeur, selectedPeriod],
  });

  const { data: auditeurs } = useQuery<Auditeur[]>({
    queryKey: ["/api/auditeurs"],
  });

  const totalKm = kilometrages?.reduce(
    (acc, k) => acc + parseFloat(k.distanceTotale),
    0
  ) || 0;

  const getPeriodLabel = (k: KilometrageAuditeur) => {
    if (selectedPeriod === "semaine" && k.semaine) {
      return `Semaine ${k.semaine}, ${k.annee}`;
    } else if (selectedPeriod === "mois" && k.mois) {
      const mois = [
        "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
        "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
      ];
      return `${mois[k.mois - 1]} ${k.annee}`;
    } else {
      return `Année ${k.annee}`;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold mb-2">Kilométrages</h1>
        <p className="text-sm sm:text-base text-muted-foreground">
          Consultez les distances parcourues par les auditeurs
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Distance Totale
            </CardTitle>
            <TrendingUp className="w-5 h-5 text-primary" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <>
                <div className="text-3xl font-bold">{totalKm.toFixed(2)}</div>
                <p className="text-xs text-muted-foreground mt-1">kilomètres</p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Auditeurs Actifs
            </CardTitle>
            <Calendar className="w-5 h-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {new Set(kilometrages?.map(k => k.idAuditeur)).size || 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">auditeurs</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Moyenne
            </CardTitle>
            <TrendingUp className="w-5 h-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {kilometrages && kilometrages.length > 0
                ? (totalKm / kilometrages.length).toFixed(2)
                : "0.00"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">km par période</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
            <Select value={selectedAuditeur} onValueChange={setSelectedAuditeur}>
              <SelectTrigger className="w-full sm:w-[240px]" data-testid="select-auditeur-filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="tous">Tous les auditeurs</SelectItem>
                {auditeurs?.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.prenom} {a.nom}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
              <SelectTrigger className="w-full sm:w-[180px]" data-testid="select-period-filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="semaine">Par semaine</SelectItem>
                <SelectItem value="mois">Par mois</SelectItem>
                <SelectItem value="annee">Par année</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Période</TableHead>
                    <TableHead className="hidden md:table-cell">Auditeur</TableHead>
                    <TableHead className="text-right">Distance (km)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {kilometrages?.map((km) => (
                    <TableRow key={km.id} data-testid={`row-kilometrage-${km.id}`}>
                      <TableCell className="font-mono text-sm">
                        <div className="min-w-[100px]">
                          <div>{getPeriodLabel(km)}</div>
                          <div className="text-xs text-muted-foreground md:hidden mt-1">
                            Auditeur: {km.idAuditeur.substring(0, 8)}...
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell font-medium">
                        Auditeur ID: {km.idAuditeur.substring(0, 8)}...
                      </TableCell>
                      <TableCell className="text-right font-mono font-semibold">
                        {parseFloat(km.distanceTotale).toFixed(2)} km
                      </TableCell>
                    </TableRow>
                  ))}
                  {!kilometrages || kilometrages.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground py-8">
                        Aucun kilométrage enregistré pour cette période
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
