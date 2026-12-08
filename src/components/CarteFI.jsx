import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/** Pastille ronde colorée (pas d'image externe : fonctionne partout, hors ligne compris). */
export const pastille = (color, size = 16, label = '') => L.divIcon({
  className: '',
  html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;color:#fff;font:600 10px/1 Inter,sans-serif">${label}</div>`,
  iconSize: [size, size],
  iconAnchor: [size / 2, size / 2],
  popupAnchor: [0, -size / 2],
});

function Ajuster({ points }) {
  const map = useMap();
  const key = points.map((p) => p.join(',')).join('|');
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) map.setView(points[0], 14);
    else map.fitBounds(points, { padding: [30, 30], maxZoom: 15 });
  }, [key, map]);
  return null;
}

/**
 * Carte OpenStreetMap.
 * marqueurs : [{ id, lat, lng, color, size, label, popup }]   liens : [[lat,lng],[lat,lng]]
 */
export default function CarteFI({ marqueurs = [], liens = [], hauteur = 420, centre = [47.322, 5.0415] }) {
  const points = marqueurs.filter((m) => m.lat != null && m.lng != null).map((m) => [m.lat, m.lng]);
  return (
    <div className="carte-fi overflow-hidden rounded-lg border" style={{ height: hauteur }}>
      <MapContainer center={centre} zoom={12} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <Ajuster points={points} />
        {liens.map((l, i) => <Polyline key={i} positions={l} pathOptions={{ color: '#6a4ce2', weight: 2, dashArray: '4 6' }} />)}
        {marqueurs.filter((m) => m.lat != null && m.lng != null).map((m) => (
          <Marker key={m.id} position={[m.lat, m.lng]} icon={pastille(m.color, m.size, m.label)}>
            {m.popup && <Popup>{m.popup}</Popup>}
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
