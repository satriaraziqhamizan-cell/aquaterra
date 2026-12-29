import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { DemoDeviceReading } from '../../types';
import { WATER_TABLE_REFERENCES } from '../../lib/waterStatus';

interface PetaPageProps {
  mode: 'demo' | 'auth';
  devices: DemoDeviceReading[];
  loading?: boolean;
  error?: string | null;
}

function markerColor(device: DemoDeviceReading): string {
  if (!device.online) return '#647b73';
  if (device.waterTableStatus === 'Dalam batas') return '#15704c';
  if (device.waterTableStatus === 'Melewati batas') return '#b91c1c';
  return '#647b73';
}

export default function PetaPage({
  mode,
  devices,
  loading = false,
  error = null,
}: PetaPageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [-1.495, 103.855],
      zoom: 11,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; Kontributor OpenStreetMap',
      maxZoom: 18,
    }).addTo(map);

    mapRef.current = map;
    layerGroupRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds: L.LatLngExpression[] = [];

    devices.forEach((d) => {
      const color = markerColor(d);
      const marker = L.circleMarker([d.lat, d.lng], {
        radius: 11,
        color: '#ffffff',
        weight: 2.5,
        fillColor: color,
        fillOpacity: 0.92,
      });

      const popupEl = document.createElement('div');
      popupEl.style.fontFamily = 'Plus Jakarta Sans, sans-serif';
      popupEl.style.fontSize = '12px';
      popupEl.style.lineHeight = '1.5';

      const title = document.createElement('strong');
      title.textContent = `${d.deviceId} — ${d.name}${d.simulated ? ' [SIMULASI]' : ''}`;
      popupEl.appendChild(title);

      const line1 = document.createElement('div');
      line1.textContent = `${d.village} · ${d.online ? 'Online' : 'Offline'}`;
      popupEl.appendChild(line1);

      const line2 = document.createElement('div');
      line2.textContent = `Status muka air: ${d.waterTableStatus}`;
      popupEl.appendChild(line2);

      const line3 = document.createElement('div');
      line3.textContent = `Muka air: ${d.waterTableDepth === null ? 'null' : `${d.waterTableDepth.toFixed(1)} cm`} · Lembap (relatif, belum dikalibrasi): ${d.soilMoisture === null ? 'null' : `${d.soilMoisture.toFixed(1)}%`} · ADC: ${d.soilMoistureAdc === null ? '—' : d.soilMoistureAdc}`;
      popupEl.appendChild(line3);

      marker.bindPopup(popupEl);
      marker.addTo(group);
      bounds.push([d.lat, d.lng]);
    });

    if (bounds.length > 0) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [48, 48], maxZoom: 13 });
    }
  }, [devices]);

  if (loading) {
    return (
      <div className="h-[460px] animate-pulse rounded-2xl border border-[#e4ebe7] bg-white" />
    );
  }

  if (error) {
    return (
      <section className="rounded-2xl border border-[#b91c1c]/25 bg-[#fef2f2] p-6 text-sm text-[#991b1b]">
        Gagal memuat peta perangkat: {error}
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#102019]">
          Peta Sebaran Perangkat {mode === 'demo' ? '(SIMULASI)' : ''}
        </h1>
        <p className="mt-1 text-sm text-[#435a52]">
          Titik sensor di wilayah studi kasus Muaro Jambi, Jambi. Klik titik untuk
          melihat nilai terbaru.
        </p>
      </div>

      {/* Legend (color always paired with text) */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-[#e4ebe7] bg-white px-4 py-3 text-xs text-[#435a52]">
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-[#15704c]" aria-hidden="true" />
          Dalam batas (&le; {WATER_TABLE_REFERENCES.limitCm} cm)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-[#b91c1c]" aria-hidden="true" />
          Melewati batas (&gt; {WATER_TABLE_REFERENCES.limitCm} cm)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-[#647b73]" aria-hidden="true" />
          Offline / Tidak dapat dihitung
        </span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#e4ebe7] bg-white shadow-xs">
        <div
          ref={containerRef}
          className="h-[440px] w-full sm:h-[520px]"
          aria-label="Peta Leaflet Muaro Jambi"
        />
      </div>

      {devices.length === 0 && (
        <p className="text-center text-xs text-[#647b73]">
          Belum ada koordinat perangkat terdaftar di database.
        </p>
      )}
    </div>
  );
}
