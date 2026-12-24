'use client';

import { useEffect, useRef } from 'react';
import { formatMoney } from '@/lib/api';

export interface MapProperty {
  id: string;
  name: string;
  slug: string;
  latitude: string;
  longitude: string;
  destination: { name: string };
  roomTypes: Array<{ baseRateMinor: number }>;
}

export function PropertyMap({ properties, querySuffix = '' }: { properties: MapProperty[]; querySuffix?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<unknown>(null);

  useEffect(() => {
    let active = true;
    async function initMap() {
      if (!containerRef.current) return;
      const L = (await import('leaflet')).default;
      if (!active || !containerRef.current) return;

      if (mapRef.current) {
        (mapRef.current as { remove: () => void }).remove();
      }

      const first = properties[0];
      const centerLat = first ? Number(first.latitude) : 35.0116;
      const centerLon = first ? Number(first.longitude) : 135.7681;

      const map = L.map(containerRef.current).setView([centerLat, centerLon], properties.length === 1 ? 13 : 3);
      mapRef.current = map;

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 18,
      }).addTo(map);

      const bounds: Array<[number, number]> = [];
      for (const p of properties) {
        const lat = Number(p.latitude);
        const lon = Number(p.longitude);
        if (Number.isNaN(lat) || Number.isNaN(lon)) continue;
        bounds.push([lat, lon]);
        const price = p.roomTypes[0] ? formatMoney(p.roomTypes[0].baseRateMinor) : 'View';
        const icon = L.divIcon({
          className: 'tripsphere-price-pin',
          html: `<div style="background:#155EEF;color:#fff;padding:4px 8px;border-radius:9999px;font-weight:700;font-size:11px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.3);border:2px solid #fff;">${price}</div>`,
          iconSize: [64, 26],
          iconAnchor: [32, 13],
        });
        L.marker([lat, lon], { icon })
          .addTo(map)
          .bindPopup(
            `<div style="min-width:160px"><strong>${p.name}</strong><br/><span style="color:#64748b;font-size:12px">${p.destination.name}</span><br/><a href="/properties/${p.slug}${querySuffix}" style="color:#155EEF;font-weight:600;font-size:12px">View Property →</a></div>`
          );
      }

      if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [30, 30] });
      }
    }

    initMap();
    return () => {
      active = false;
      if (mapRef.current) {
        (mapRef.current as { remove: () => void }).remove();
        mapRef.current = null;
      }
    };
  }, [properties, querySuffix]);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <div ref={containerRef} className="h-[460px] w-full z-10" aria-label="Interactive OpenStreetMap of properties" />
    </div>
  );
}
