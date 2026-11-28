import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPinIcon } from '@/components/ui/icons';
import './customerLocationMap.css';

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** Tautan rute Google Maps dari posisi penyedia saat ini ke titik pelanggan. */
const directionsUrl = (lat, lng) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;

const pinIcon = L.divIcon({
  className: 'clm-marker',
  html: '<span class="clm-pin" aria-hidden="true"></span>',
  iconSize: [28, 36],
  iconAnchor: [14, 34],
});

/**
 * Peta titik lokasi pelanggan untuk penyedia (hanya pesanan "di lokasi pelanggan" yang sudah
 * diterima/berjalan; backend mengosongkan koordinat di luar status itu).
 */
export default function CustomerLocationMap({ lat, lng, address, customer, navigationUrl }) {
  const containerRef = useRef(null);
  const routeHref = navigationUrl || directionsUrl(lat, lng);

  useEffect(() => {
    if (!containerRef.current) return undefined;
    const map = L.map(containerRef.current, {
      zoomControl: true,
      scrollWheelZoom: false,
      attributionControl: true,
    }).setView([lat, lng], 16);
    L.tileLayer(TILE_URL, {
      maxZoom: 19,
      attribution: TILE_ATTRIBUTION,
      // Tile server OSM menolak request tanpa Referer (index.html memasang no-referrer).
      referrerPolicy: 'strict-origin-when-cross-origin',
    }).addTo(map);
    map.attributionControl.setPrefix(false);
    L.marker([lat, lng], { icon: pinIcon, keyboard: false }).addTo(map);
    return () => map.remove();
  }, [lat, lng]);

  return (
    <div className="clm">
      <div
        ref={containerRef}
        className="clm__map"
        role="region"
        aria-label={`Peta lokasi ${customer}${address ? `: ${address}` : ''}`}
      />
      <div className="clm__actions">
        <a className="dash-btn dash-btn--primary" href={routeHref} target="_blank" rel="noreferrer">
          <MapPinIcon size={18} />
          Buka Rute di Google Maps
          <span className="visually-hidden"> (tab baru)</span>
        </a>
        <span className="dash-muted">Rute dihitung dari lokasi Anda saat ini.</span>
      </div>
    </div>
  );
}
