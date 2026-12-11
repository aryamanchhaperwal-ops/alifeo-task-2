import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { VenueSummary } from '../../types';
import { formatCurrency } from '../../lib/format';

const TILE_URL =
  import.meta.env.VITE_OSM_TILE_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION =
  import.meta.env.VITE_OSM_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function createPinIcon(isActive = false) {
  return L.divIcon({
    className: '',
    html: `<div style="width:${isActive ? 18 : 14}px;height:${
      isActive ? 18 : 14
    }px;border-radius:9999px;background:${isActive ? '#956400' : '#111111'};border:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>`,
    iconSize: [isActive ? 18 : 14, isActive ? 18 : 14],
    iconAnchor: [isActive ? 9 : 7, isActive ? 9 : 7]
  });
}

export function VenueMap({
  venues,
  center,
  heightClass = 'h-[460px]',
  onSelectVenue
}: {
  venues: VenueSummary[];
  center?: [number, number]; // [lat, lng]
  heightClass?: string;
  onSelectVenue?: (venue: VenueSummary) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] = center ?? [12.9716, 77.5946];
    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: 11,
      scrollWheelZoom: false
    });

    L.tileLayer(TILE_URL, {
      attribution: ATTRIBUTION,
      maxZoom: 19
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const coords: [number, number][] = [];
    for (const venue of venues) {
      const [lng, lat] = venue.location.coordinates;
      const latLng: [number, number] = [lat, lng];
      coords.push(latLng);

      const marker = L.marker(latLng, { icon: createPinIcon(false) });
      const popupEl = document.createElement('div');
      popupEl.className = 'min-w-[200px]';
      popupEl.innerHTML = `
        <div style="font-weight:600;font-size:13px;color:#111111;margin-bottom:2px;">${venue.name}</div>
        <div style="font-size:12px;color:#787774;margin-bottom:6px;">${venue.address.cityName} &middot; Up to ${venue.capacity.maxGuests} guests</div>
        <div style="font-size:12px;font-weight:600;color:#111111;">From ${formatCurrency(venue.pricingGuidance.startingPrice, venue.pricingGuidance.currency)}</div>
      `;

      if (onSelectVenue) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'View venue details';
        btn.style.cssText =
          'margin-top:8px;width:100%;padding:6px 10px;border-radius:6px;background:#111111;color:#FFFFFF;font-size:12px;font-weight:500;cursor:pointer;border:none;';
        btn.onclick = () => onSelectVenue(venue);
        popupEl.appendChild(btn);
      }

      marker.bindPopup(popupEl);
      marker.addTo(group);
    }

    if (coords.length > 1) {
      map.fitBounds(L.latLngBounds(coords), { padding: [40, 40], maxZoom: 14 });
    } else if (coords.length === 1) {
      map.setView(coords[0], 14);
    } else if (center) {
      map.setView(center, 11);
    }
  }, [venues, center, onSelectVenue]);

  return (
    <div className={`overflow-hidden rounded-xl border border-[#EAEAEA] ${heightClass}`}>
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}
