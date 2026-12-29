import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { getDemoHistory, type HistoryPoint } from '../../data/demoSimulation';
import { authFetch } from '../../lib/firebase';
import { DemoDeviceReading, DemoScenario } from '../../types';

interface RiwayatPageProps {
  mode: 'demo' | 'auth';
  devices: DemoDeviceReading[];
  scenario?: DemoScenario;
}

export default function RiwayatPage({
  mode,
  devices,
  scenario = 'normal',
}: RiwayatPageProps) {
  const [deviceFilter, setDeviceFilter] = useState<string>('all');
  const [range, setRange] = useState<'24h' | '7d' | '30d'>('7d');
  const [rows, setRows] = useState<HistoryPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode === 'demo') {
      const targetDevices =
        deviceFilter === 'all' ? devices.map((d) => d.deviceId) : [deviceFilter];
      const merged = targetDevices
        .flatMap((id) => getDemoHistory(id, scenario, range))
        .sort(
          (a, b) =>
            new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime()
        );
      setRows(merged);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    const qs =
      deviceFilter === 'all'
        ? `range=${range}`
        : `device_id=${encodeURIComponent(deviceFilter)}&range=${range}`;
    authFetch(`/api/readings?${qs}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? 'Gagal memuat riwayat.');
        if (!cancelled) setRows(data.readings as HistoryPoint[]);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Gagal memuat riwayat.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, deviceFilter, range, scenario, devices]);

  const handleExportCsv = () => {
    const hasSimulated = mode === 'demo' || rows.some((r) => r.isSimulated);
    const headers = [
      'Sumber',
      'Waktu',
      'Device ID',
      'Kelembapan Relatif (%) - belum dikalibrasi',
      'Kelembapan ADC Mentah',
      'Kedalaman Muka Air (cm)',
      'Suhu Tanah (C)',
      'Curah Hujan (mm)',
      'Message ID',
    ];
    const body = rows.map((r) =>
      [
        r.isSimulated || mode === 'demo' ? 'SIMULASI' : 'PERANGKAT',
        r.recordedAt,
        r.deviceId,
        r.soilMoisture === null ? '' : r.soilMoisture.toFixed(1),
        r.soilMoistureAdc === null ? '' : String(r.soilMoistureAdc),
        r.waterTableDepth === null ? '' : r.waterTableDepth.toFixed(1),
        r.soilTemperature === null ? '' : r.soilTemperature.toFixed(1),
        r.rainfall === null ? '' : r.rainfall.toFixed(1),
        r.messageId,
      ].join(',')
    );
    const csv = [headers.join(','), ...body].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${hasSimulated ? 'SIMULASI_' : ''}gambut-sentinel-riwayat-${range}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#102019]">
            Riwayat &amp; Laporan {mode === 'demo' ? '(SIMULASI)' : ''}
          </h1>
          <p className="mt-1 text-sm text-[#435a52]">
            Filter riwayat pembacaan, ekspor CSV, dan cetak laporan PDF.
            {mode === 'demo' ? ' Semua baris dan file ekspor diberi label SIMULASI.' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={handleExportCsv}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#c9d5ce] bg-white px-4 text-xs font-semibold text-[#102019] hover:border-[#15704c] disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#15704c] px-4 text-xs font-semibold text-white hover:bg-[#0e4a33] disabled:opacity-50 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            <span>Cetak / PDF</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <select
          aria-label="Filter perangkat"
          value={deviceFilter}
          onChange={(e) => setDeviceFilter(e.target.value)}
          className="min-h-[44px] rounded-xl border border-[#e4ebe7] bg-white px-3 text-sm text-[#102019] focus:border-[#15704c] focus:outline-none"
        >
          <option value="all">Semua perangkat</option>
          {devices.map((d) => (
            <option key={d.deviceId} value={d.deviceId}>
              {d.deviceId} — {d.name}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1 rounded-xl bg-[#eff4f1] p-1">
          {(['24h', '7d', '30d'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                range === r
                  ? 'bg-white text-[#102019] shadow-xs'
                  : 'text-[#435a52] hover:text-[#102019]'
              }`}
            >
              {r === '24h' ? '24 jam' : r === '7d' ? '7 hari' : '30 hari'}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#b91c1c]/25 bg-[#fef2f2] px-4 py-3 text-sm text-[#991b1b]"
        >
          {error}
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-[#e4ebe7] bg-white shadow-xs">
        <div className="border-b border-[#e4ebe7] px-6 py-3.5 text-xs text-[#647b73] tabular-nums">
          Menampilkan {rows.length} baris pembacaan
          {mode === 'demo' ? ' · Sumber: SIMULASI' : ''}
        </div>
        {loading ? (
          <div className="h-48 animate-pulse bg-[#f5f8f6]" />
        ) : rows.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-[#647b73]">
            Tidak ada data pembacaan pada filter ini.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e4ebe7] bg-[#f5f8f6] font-medium text-[#435a52]">
                  <th className="px-5 py-3">Waktu</th>
                  <th className="px-4 py-3">Perangkat</th>
                  <th className="px-4 py-3">Sumber</th>
                  <th className="px-4 py-3 text-right">Muka Air</th>
                  <th className="px-4 py-3 text-right">Lembap (Relatif)</th>
                  <th className="px-4 py-3 text-right">ADC</th>
                  <th className="px-4 py-3 text-right">Suhu</th>
                  <th className="px-5 py-3 text-right">Hujan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eff4f1]">
                {rows.slice(0, 150).map((r) => (
                  <tr key={r.id} className="hover:bg-[#f5f8f6]">
                    <td className="px-5 py-2.5 font-mono text-[#435a52] tabular-nums">
                      {new Date(r.recordedAt).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-[#102019]">
                      {r.deviceId}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[#8a5a2b]">
                      {r.isSimulated || mode === 'demo' ? 'SIMULASI' : 'Perangkat'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {r.waterTableDepth === null
                        ? 'null'
                        : `${r.waterTableDepth.toFixed(1)} cm`}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {r.soilMoisture === null
                        ? 'null'
                        : `${r.soilMoisture.toFixed(1)}%`}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[#647b73] tabular-nums">
                      {r.soilMoistureAdc === null ? '—' : r.soilMoistureAdc}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {r.soilTemperature === null
                        ? 'null'
                        : `${r.soilTemperature.toFixed(1)} °C`}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono tabular-nums">
                      {r.rainfall === null ? 'null' : `${r.rainfall.toFixed(1)} mm`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
