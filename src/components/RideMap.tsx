import { useEffect, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import { TILE_URL, TILE_ATTRIBUTION, DEFAULT_CENTER, DEFAULT_ZOOM } from "@/lib/geo";

export type MapMarker = {
  id: string | number;
  position: [number, number];
  kind: "pickup" | "dropoff" | "driver" | "car";
  label?: string;
};

function icon(kind: MapMarker["kind"]) {
  const html =
    kind === "pickup"
      ? `<div style="width:18px;height:18px;border-radius:50%;background:#00C853;border:4px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35)"></div>`
      : kind === "dropoff"
        ? `<div style="width:18px;height:18px;border-radius:4px;background:#0F172A;border:4px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35)"></div>`
        : `<div style="width:34px;height:34px;border-radius:50%;background:#0F172A;border:3px solid #00C853;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,.4)">
             <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00C853" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H9c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 3 14v2c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>
           </div>`;
  return L.divIcon({ html, className: "", iconSize: [34, 34], iconAnchor: [17, 17] });
}

function Recenter({ center, zoom }: { center: [number, number]; zoom?: number }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo(center, zoom ?? map.getZoom(), { duration: 0.8 });
  }, [center[0], center[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length >= 2) {
      map.fitBounds(L.latLngBounds(points.map((p) => L.latLng(p[0], p[1]))), { padding: [50, 50] });
    }
  }, [points.length]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export default function RideMap({
  center = DEFAULT_CENTER,
  zoom = DEFAULT_ZOOM,
  markers = [],
  route,
  fitRoute = false,
  onClick,
  className = "",
  interactive = true,
}: {
  center?: [number, number];
  zoom?: number;
  markers?: MapMarker[];
  route?: [number, number][];
  fitRoute?: boolean;
  onClick?: (lat: number, lng: number) => void;
  className?: string;
  interactive?: boolean;
}) {
  const ClickHandler = useMemo(
    () =>
      function ClickHandlerInner() {
        const map = useMap();
        useEffect(() => {
          if (!onClick) return;
          const fn = (e: L.LeafletMouseEvent) => onClick(e.latlng.lat, e.latlng.lng);
          map.on("click", fn);
          return () => {
            map.off("click", fn);
          };
        }, [map]);
        return null;
      },
    [onClick],
  );

  return (
    <div className={`overflow-hidden ${className}`}>
      <MapContainer
        center={center}
        zoom={zoom}
        className="h-full w-full z-0"
        zoomControl={interactive}
        scrollWheelZoom={interactive}
        dragging={interactive}
        doubleClickZoom={interactive}
        attributionControl={true}
      >
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
        <Recenter center={center} />
        {route && route.length > 1 && (
          <Polyline positions={route} pathOptions={{ color: "#00C853", weight: 5, opacity: 0.85 }} />
        )}
        {fitRoute && route && route.length > 1 && <FitBounds points={route} />}
        {markers.map((m) => (
          <Marker key={m.id} position={m.position} icon={icon(m.kind)} />
        ))}
        {onClick && <ClickHandler />}
      </MapContainer>
    </div>
  );
}
