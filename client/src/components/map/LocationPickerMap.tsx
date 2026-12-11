import { useEffect, useRef } from 'react';
import L from 'leaflet';

const TILE_URL =
  import.meta.env.VITE_OSM_TILE_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION =
  import.meta.env.VITE_OSM_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export function LocationPickerMap({
  lng,
  lat,
  onChange
}: {
  lng: number;
  lat: number;
  onChange: (nextLng: number, nextLat: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const safeLat = Number.isFinite(lat) && lat !== 0 ? lat : 12.9716;
    const safeLng = Number.isFinite(lng) && lng !== 0 ? lng : 77.5946;

    const map = L.map(containerRef.current, {
      center: [safeLat, safeLng],
      zoom: 12,
      scrollWheelZoom: false
    });

    L.tileLayer(TILE_URL, {
      attribution: ATTRIBUTION,
      maxZoom: 19
    }).addTo(map);

    const icon = L.divIcon({
      className: '',
      html: '<div style="width:18px;height:18px;border-radius:9999px;background:#111111;border:3px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9]
    });

    const marker = L.marker([safeLat, safeLng], { draggable: true, icon }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onChange(Number(pos.lng.toFixed(6)), Number(pos.lat.toFixed(6)));
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      marker.setLatLng(e.latlng);
      onChange(Number(e.latlng.lng.toFixed(6)), Number(e.latlng.lat.toFixed(6)));
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return;
    const current = markerRef.current.getLatLng();
    if (Math.abs(current.lat - lat) > 0.0001 || Math.abs(current.lng - lng) > 0.0001) {
      markerRef.current.setLatLng([lat, lng]);
      mapRef.current.setView([lat, lng]);
    }
  }, [lat, lng]);

  return (
    <div className="space-y-1.5">
      <div className="h-56 overflow-hidden rounded-lg border border-[#EAEAEA]">
        <div ref={containerRef} className="h-full w-full" />
      </div>
      <p className="text-xs text-[#787774]">
        Click anywhere on the map or drag the pin to set exact coordinates.
      </p>
    </div>
  );
}
