import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './serviceAreaLeaflet.css';

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const DEFAULT_RADIUS_KM = 5;

const centerIcon = L.divIcon({
  className: 'sal-marker',
  html: '<span class="sal-pin" aria-hidden="true"></span>',
  iconSize: [28, 36],
  iconAnchor: [14, 34],
});

/**
 * Peta OpenStreetMap area layanan penyedia: titik pusat (koordinat publik yang sudah
 * dibulatkan ±1 km, bukan alamat asli) dan lingkaran radius jangkauan.
 */
export default function ServiceAreaLeaflet({ lat, lng, radiusKm, label }) {
  const containerRef = useRef(null);
  const radius = (Number(radiusKm) > 0 ? Number(radiusKm) : DEFAULT_RADIUS_KM) * 1000;

  useEffect(() => {
    if (!containerRef.current) return undefined;
    const map = L.map(containerRef.current, {
      zoomControl: true,
      scrollWheelZoom: false,
      // Peta hanya ilustrasi: tidak menjadi jebakan fokus/geser saat menggulir halaman.
      dragging: !L.Browser.mobile,
      keyboard: false,
      attributionControl: true,
    });
    L.tileLayer(TILE_URL, {
      maxZoom: 18,
      attribution: TILE_ATTRIBUTION,
      // Tile server OSM menolak request tanpa Referer (index.html memasang no-referrer).
      referrerPolicy: 'strict-origin-when-cross-origin',
    }).addTo(map);
    map.attributionControl.setPrefix(false);
    const circle = L.circle([lat, lng], {
      radius,
      color: '#3b7dd8',
      weight: 2,
      dashArray: '6 6',
      fillColor: '#3b7dd8',
      fillOpacity: 0.12,
      interactive: false,
    }).addTo(map);
    L.marker([lat, lng], { icon: centerIcon, keyboard: false, interactive: false }).addTo(map);
    try {
      map.fitBounds(circle.getBounds(), { padding: [12, 12] });
    } catch {
      map.setView([lat, lng], 12);
    }
    return () => map.remove();
  }, [lat, lng, radius]);

  return <div ref={containerRef} className="sal-map" role="img" aria-label={label} />;
}
