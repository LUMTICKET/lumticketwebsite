"use client";

import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Coords } from "@/lib/geo";

// Fix default marker icons (webpack/next asset handling).
const icon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const userIcon = L.divIcon({
  className: "lum-map-user",
  html: '<span style="display:block;width:16px;height:16px;border-radius:50%;background:#1e6bff;border:3px solid #fff;box-shadow:0 0 0 2px #1e6bff55"></span>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

function FitBounds({ points }: { points: Coords[] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length < 2) return;
    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng]));
    map.fitBounds(bounds, { padding: [40, 40] });
  }, [map, points]);
  return null;
}

export default function TripMap({
  user,
  destination,
  destinationLabel,
}: {
  user: Coords | null;
  destination: Coords | null;
  destinationLabel: string;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div className="lum-map-placeholder" />;

  const center: Coords = destination ?? user ?? { lat: -13.9626, lng: 33.7741 }; // Lilongwe default
  const points: Coords[] = [];
  if (user) points.push(user);
  if (destination) points.push(destination);

  return (
    <div className="lum-map-wrap">
      <MapContainer center={[center.lat, center.lng]} zoom={7} scrollWheelZoom={false} className="lum-map">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
        />
        {user && (
          <Marker position={[user.lat, user.lng]} icon={userIcon}>
            <Popup>You are here</Popup>
          </Marker>
        )}
        {destination && (
          <Marker position={[destination.lat, destination.lng]} icon={icon}>
            <Popup>{destinationLabel}</Popup>
          </Marker>
        )}
        {user && destination && (
          <Polyline
            positions={[
              [user.lat, user.lng],
              [destination.lat, destination.lng],
            ]}
            pathOptions={{ color: "#e11d48", weight: 3, dashArray: "8 6" }}
          />
        )}
        <FitBounds points={points} />
      </MapContainer>
    </div>
  );
}