import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import type { MouvementAuditeur, Auditeur } from "@shared/schema";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Activity, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";

// Fix for default marker icons in Leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

interface AuditeurPosition {
  auditeur: Auditeur;
  dernierMouvement: MouvementAuditeur;
}

function MapUpdater({ positions }: { positions: AuditeurPosition[] }) {
  const map = useMap();

  useEffect(() => {
    if (positions && positions.length > 0) {
      const bounds = L.latLngBounds(
        positions.map((p) => [
          parseFloat(p.dernierMouvement.latitude),
          parseFloat(p.dernierMouvement.longitude),
        ])
      );
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [positions, map]);

  return null;
}

export default function CartePage() {
  const { data: positions } = useQuery<AuditeurPosition[]>({
    queryKey: ["/api/auditeurs/positions"],
    refetchInterval: 10000, // Refresh every 10 seconds
  });

  const activeAuditeurs = positions?.filter((p) => p.dernierMouvement) || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold mb-1">Carte en direct</h1>
        <p className="text-xs text-muted-foreground">
          Suivez la position en temps réel de vos auditeurs actifs
        </p>
      </div>

      <div className="grid lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3">
          <Card>
            <CardContent className="p-0">
              <div className="h-[600px] rounded-md overflow-hidden">
                <MapContainer
                  center={[45.5, -73.6]}
                  zoom={10}
                  className="h-full w-full"
                  data-testid="map-container"
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  {activeAuditeurs.map((pos) => (
                    <Marker
                      key={pos.auditeur.id}
                      position={[
                        parseFloat(pos.dernierMouvement.latitude),
                        parseFloat(pos.dernierMouvement.longitude),
                      ]}
                    >
                      <Popup>
                        <div className="text-sm">
                          <p className="font-semibold">
                            {pos.auditeur.prenom} {pos.auditeur.nom}
                          </p>
                          <p className="text-muted-foreground text-xs">
                            {new Date(pos.dernierMouvement.dateHeure).toLocaleString("fr-FR")}
                          </p>
                        </div>
                      </Popup>
                    </Marker>
                  ))}
                  <MapUpdater positions={activeAuditeurs} />
                </MapContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Activity className="w-5 h-5 text-green-600" />
                Auditeurs actifs
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold mb-1">{activeAuditeurs.length}</div>
              <p className="text-sm text-muted-foreground">En déplacement</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Liste des auditeurs</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {activeAuditeurs.map((pos) => (
                <div
                  key={pos.auditeur.id}
                  className="flex items-start gap-3 p-3 rounded-md bg-muted/50"
                  data-testid={`auditeur-active-${pos.auditeur.id}`}
                >
                  <div className="w-8 h-8 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center flex-shrink-0">
                    <MapPin className="w-4 h-4 text-green-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm">
                      {pos.auditeur.prenom} {pos.auditeur.nom}
                    </p>
                    <p className="text-xs text-muted-foreground font-mono">
                      {new Date(pos.dernierMouvement.dateHeure).toLocaleTimeString("fr-FR")}
                    </p>
                  </div>
                  <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                    Actif
                  </Badge>
                </div>
              ))}
              {activeAuditeurs.length === 0 && (
                <div className="text-center text-sm text-muted-foreground py-8">
                  Aucun auditeur actif actuellement
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
