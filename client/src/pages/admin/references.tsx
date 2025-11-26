import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BookOpen } from "lucide-react";

type Reference = {
  code: string;
  description: string;
  category: string;
};

export default function ReferencesPage() {
  const activityReferences: Reference[] = [
    {
      code: "A",
      description: "Production végétale y compris la récolte spontanée",
      category: "Activité",
    },
    {
      code: "B",
      description: "La production animale y compris l'apiculture",
      category: "Activité",
    },
    {
      code: "C",
      description: "Aquaculture",
      category: "Activité",
    },
    {
      code: "D",
      description: "Produits agricoles transformés destinés à l'alimentation humaine",
      category: "Activité",
    },
    {
      code: "E",
      description: "Produits agricoles transformés destinés à l'alimentation animale",
      category: "Activité",
    },
    {
      code: "F",
      description: "Matériel de reproduction végétative et semences utilisés à des fins de culture",
      category: "Activité",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold mb-2">Références</h1>
        <p className="text-sm sm:text-base text-muted-foreground">
          Signification des codes et symboles utilisés dans le système
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-primary" />
            </div>
            <div>
              <CardTitle>Codes d'Activité</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Codes utilisés pour identifier les types d'activités des opérateurs
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-24">Code</TableHead>
                  <TableHead>Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activityReferences.map((ref) => (
                  <TableRow key={ref.code} data-testid={`row-reference-${ref.code}`}>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className="font-mono text-base px-3 py-1"
                        data-testid={`badge-code-${ref.code}`}
                      >
                        {ref.code}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm md:text-base" data-testid={`text-description-${ref.code}`}>
                      {ref.description}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card className="border-dashed">
        <CardContent className="p-8 text-center">
          <BookOpen className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-50" />
          <h3 className="text-lg font-semibold mb-2">Autres Références</h3>
          <p className="text-sm text-muted-foreground">
            D'autres références et codes seront ajoutés ici au fur et à mesure de leur définition
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
