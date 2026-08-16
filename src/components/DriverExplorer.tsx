import { useEffect, useMemo, useState } from "react";
import {
  MapPin,
  Phone,
  MessageCircle,
  Star,
  Loader2,
  Navigation,
  Users,
  RefreshCw,
} from "lucide-react";
import RideMap, { type MapMarker } from "@/components/RideMap";
import ChatDialog from "@/components/ChatDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trpc } from "@/providers/trpc";
import { haversineKm, etaMinutes } from "@/lib/geo";

const CITY_KEY = "gosafiri_city";

/** Explorateur : chauffeurs en ligne dans la ville choisie, carte live, appel & chat. */
export default function DriverExplorer() {
  const [city, setCity] = useState<string>(() => localStorage.getItem(CITY_KEY) ?? "");
  const [userPos, setUserPos] = useState<[number, number] | null>(null);
  const [chatWith, setChatWith] = useState<{ id: number; name: string } | null>(null);

  const { data: cities, isLoading: citiesLoading } = trpc.driver.cities.useQuery(undefined, {
    refetchInterval: 15000,
  });
  const { data: drivers, isLoading: driversLoading, refetch } = trpc.driver.onlineByCity.useQuery(
    { city },
    { enabled: !!city, refetchInterval: 5000 },
  );

  useEffect(() => {
    if (city) localStorage.setItem(CITY_KEY, city);
  }, [city]);

  // Position du client pour calculer distances & ETA
  useEffect(() => {
    if (!navigator.geolocation) return;
    const id = navigator.geolocation.watchPosition(
      (pos) => setUserPos([pos.coords.latitude, pos.coords.longitude]),
      () => {},
      { enableHighAccuracy: false, maximumAge: 30000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, []);

  const withDistance = useMemo(
    () =>
      (drivers ?? []).map((d) => {
        const dist =
          userPos && d.lat != null && d.lng != null
            ? haversineKm(userPos, [d.lat, d.lng])
            : null;
        return { ...d, distanceKm: dist, eta: dist != null ? etaMinutes(dist) : null };
      }),
    [drivers, userPos],
  );

  const markers: MapMarker[] = withDistance
    .filter((d) => d.lat != null && d.lng != null)
    .map((d) => ({
      id: d.userId,
      position: [d.lat!, d.lng!] as [number, number],
      kind: "car",
    }));
  if (userPos) markers.unshift({ id: "me", position: userPos, kind: "pickup" });

  // ── Sélecteur de ville obligatoire ──
  if (!city) {
    return (
      <Card className="rounded-3xl">
        <CardContent className="py-14 text-center max-w-md mx-auto space-y-5">
          <MapPin className="h-12 w-12 mx-auto text-[#00C853]" />
          <div>
            <h3 className="text-xl font-bold">Choisir une ville</h3>
            <p className="text-sm text-slate-500 mt-1">
              Sélectionnez votre ville pour voir les chauffeurs en ligne autour de vous.
            </p>
          </div>
          {citiesLoading ? (
            <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#00C853]" />
          ) : cities?.length ? (
            <Select onValueChange={setCity}>
              <SelectTrigger className="h-12 rounded-2xl">
                <SelectValue placeholder="Choisir une ville" />
              </SelectTrigger>
              <SelectContent>
                {cities.map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <p className="text-sm text-slate-500">
              Aucun chauffeur en ligne pour le moment. Revenez dans quelques minutes.
            </p>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {/* Barre ville + compteur */}
      <div className="flex flex-wrap items-center gap-3">
        <Select value={city} onValueChange={setCity}>
          <SelectTrigger className="h-11 rounded-2xl w-56">
            <SelectValue placeholder="Choisir une ville" />
          </SelectTrigger>
          <SelectContent>
            {(cities ?? []).map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
            {!cities?.includes(city) && <SelectItem value={city}>{city}</SelectItem>}
          </SelectContent>
        </Select>
        <Badge className="bg-[#00C853]/10 text-[#00A344] dark:text-[#00C853] border border-[#00C853]/30 px-3 py-1.5">
          <span className="h-2 w-2 rounded-full bg-[#00C853] animate-pulse mr-2" />
          {withDistance.length} chauffeur{withDistance.length > 1 ? "s" : ""} en ligne
        </Badge>
        <Button variant="ghost" size="icon" onClick={() => refetch()} title="Actualiser">
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      {/* Carte live */}
      <RideMap
        markers={markers}
        center={userPos ?? (markers[0]?.position as [number, number]) ?? undefined}
        className="h-[380px] md:h-[440px] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-lg"
      />
      <p className="text-xs text-slate-400 flex items-center gap-1.5">
        <Navigation className="h-3 w-3" />
        Carte actualisée toutes les 5 s — le point vert, c'est vous.
      </p>

      {/* Liste des chauffeurs */}
      {driversLoading ? (
        <div className="grid place-items-center py-16"><Loader2 className="h-8 w-8 animate-spin text-[#00C853]" /></div>
      ) : withDistance.length === 0 ? (
        <Card className="rounded-3xl">
          <CardContent className="py-12 text-center">
            <Users className="h-10 w-10 mx-auto text-slate-300 dark:text-slate-600" />
            <p className="mt-3 font-semibold">Aucun chauffeur en ligne à {city}</p>
            <p className="text-sm text-slate-500 mt-1">Essayez une autre ville ou revenez plus tard.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {withDistance.map((d) => (
            <Card key={d.userId} className="rounded-3xl">
              <CardContent className="py-5 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-full bg-[#00C853]/15 grid place-items-center font-bold text-[#00A344] dark:text-[#00C853]">
                    {d.name[0]?.toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{d.name}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {d.vehicle || "Véhicule"}{d.plate ? ` · ${d.plate}` : ""}
                    </p>
                  </div>
                  <span className="flex items-center gap-1 text-sm font-semibold shrink-0">
                    <Star className="h-4 w-4 fill-[#00C853] text-[#00C853]" />{d.rating.toFixed(1)}
                  </span>
                </div>

                <div className="flex gap-2 text-xs">
                  {d.distanceKm != null && (
                    <Badge variant="secondary">{d.distanceKm} km de vous</Badge>
                  )}
                  {d.eta != null && (
                    <Badge variant="secondary">Arrivée ≈ {d.eta} min</Badge>
                  )}
                  <Badge className={d.status === "online"
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                    : "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300"}>
                    {d.status === "online" ? "Disponible" : "En course"}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {d.phone ? (
                    <a href={`tel:${d.phone}`}>
                      <Button variant="outline" className="w-full rounded-xl">
                        <Phone className="h-4 w-4 mr-2 text-[#00A344] dark:text-[#00C853]" /> 📞 Appeler
                      </Button>
                    </a>
                  ) : (
                    <Button variant="outline" className="rounded-xl" disabled>
                      <Phone className="h-4 w-4 mr-2" /> 📞 Appeler
                    </Button>
                  )}
                  <Button
                    className="rounded-xl bg-[#00C853] hover:bg-[#00A344] text-white"
                    onClick={() => setChatWith({ id: d.userId, name: d.name })}
                  >
                    <MessageCircle className="h-4 w-4 mr-2" /> 💬 Discuter
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ChatDialog
        withUserId={chatWith?.id ?? null}
        withName={chatWith?.name ?? ""}
        open={chatWith !== null}
        onClose={() => setChatWith(null)}
      />
    </div>
  );
}
