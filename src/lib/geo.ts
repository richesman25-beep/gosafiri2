export type GeoPlace = { label: string; lat: number; lng: number };

export const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
export const DEFAULT_CENTER: [number, number] = [18.54, -72.34];
export const DEFAULT_ZOOM = 12;

export function formatMoney(amount: number, symbol: string, decimals: number) {
  return `${(amount / 10 ** decimals).toLocaleString("fr", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} ${symbol}`;
}

export function haversineKm([lat1, lng1]: [number, number], [lat2, lng2]: [number, number]) {
  const radians = Math.PI / 180;
  const a = Math.sin((lat2 - lat1) * radians / 2) ** 2
    + Math.cos(lat1 * radians) * Math.cos(lat2 * radians) * Math.sin((lng2 - lng1) * radians / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
}

function photonUrl(path: string, params: URLSearchParams) {
  const endpoint = import.meta.env.VITE_GEOCODER_URL;
  if (!endpoint) throw new Error("Service de recherche d’adresses indisponible.");
  return new URL(`${path}?${params}`, endpoint);
}

type PhotonResponse = {
  features: Array<{
    geometry: { coordinates: [number, number] };
    properties: { name?: string; street?: string; city?: string; country?: string };
  }>;
};

async function lookup(path: string, params: URLSearchParams): Promise<GeoPlace[]> {
  const response = await fetch(photonUrl(path, params), { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error("La recherche d’adresses a échoué.");
  const { features } = await response.json() as PhotonResponse;
  return features.flatMap(({ geometry, properties }) => {
    const [lng, lat] = geometry.coordinates;
    const label = [...new Set([properties.name, properties.street, properties.city, properties.country].filter(Boolean))].join(", ");
    return label && Number.isFinite(lat) && Number.isFinite(lng) ? [{ lat, lng, label }] : [];
  });
}

export function searchAddress(query: string, near?: [number, number]) {
  if (query.trim().length < 3) return Promise.resolve([]);
  const params = new URLSearchParams({ q: query.trim(), limit: "5" });
  if (near) {
    params.set("lat", String(near[0]));
    params.set("lon", String(near[1]));
  }
  return lookup("api", params);
}

export async function reverseGeocode(lat: number, lng: number) {
  const params = new URLSearchParams({ lat: String(lat), lon: String(lng), limit: "1" });
  const [place] = await lookup("reverse", params);
  return place ? { ...place, lat, lng } : null;
}
