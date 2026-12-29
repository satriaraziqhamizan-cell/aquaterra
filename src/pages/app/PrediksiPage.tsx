import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { SensorChart, type ChartPoint } from '../../components/SensorChart';
import { getDemoHistory, type HistoryPoint } from '../../data/demoSimulation';
import { computeForecastWithHoldout } from '../../lib/analytics';
import { authFetch } from '../../lib/firebase';
import { DemoDeviceReading, DemoScenario } from '../../types';

interface PrediksiPageProps {
  mode: 'demo' | 'auth';
  devices: DemoDeviceReading[];
  scenario?: DemoScenario;
}

export default function PrediksiPage({
  mode,
  devices,
  scenario = 'normal',
}: PrediksiPageProps) {
  const [selectedId, setSelectedId] = useState(devices[0]?.deviceId ?? '');
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [loading, setLoading] = useState(false);

  const active =
    devices.find((d) => d.deviceId === selectedId) ?? devices[0] ?? null;

  useEffect(() => {
    if (!active) return;
    if (mode === 'demo') {
      setHistory(getDemoHistory(active.deviceId, scenario, '30d'));
      return;
    }
    let cancelled = false;
    setLoading(true);
    authFetch(
      `/api/readings?device_id=${encodeURIComponent(active.deviceId)}&range=30d`
    )
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) {
          const ordered = [...(data.readings as HistoryPoint[])].sort(
            (a, b) =>
              new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime()
          );
          setHistory(ordered);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, active?.deviceId, scenario]);

  if (!active) {
    return (
      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-[#102019]">Prediksi 3 Hari</h1>
        <p className="mt-2 text-sm text-[#435a52]">Belum ada perangkat terdaftar.</p>
      </section>
    );
  }

  const valid = history.filter(
    (h): h is HistoryPoint & { waterTableDepth: number } =>
      h.waterTableDepth !== null
  );

  const result = computeForecastWithHoldout(
    history.map((h) => ({ recordedAt: h.recordedAt, value: h.waterTableDepth })),
    [1, 2, 3]
  );

  const chartPoints: ChartPoint[] = [];
  if (result.enoughForForecast) {
    const recent = valid.slice(-14);
    recent.forEach((v) => {
      const dt = new Date(v.recordedAt);
      chartPoints.push({
        label: dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }),
        fullTime: dt.toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
        value: v.waterTableDepth,
        forecast: false,
      });
    });

    result.forecasts.forEach((f) => {
      const dt = new Date(f.dateIso);
      chartPoints.push({
        label: `+${f.dayOffset} hr`,
        fullTime: dt.toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
        value: f.predictedCm,
        forecast: true,
      });
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold text-[#8a5a2b]">
            Perkiraan sederhana, belum tervalidasi
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#102019]">
            Prediksi Tren Linear 3 Hari {mode === 'demo' ? '(SIMULASI)' : ''}
          </h1>
          <p className="mt-1 text-sm text-[#435a52]">
            Proyeksi garis lurus kedalaman muka air dari seluruh titik valid dalam
            riwayat. Tidak memakai klaim model cerdas dan bukan jaminan cuaca.
          </p>
        </div>

        <select
          aria-label="Pilih perangkat prediksi"
          value={active.deviceId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="min-h-[44px] rounded-xl border border-[#e4ebe7] bg-white px-3 text-sm font-medium text-[#102019] focus:border-[#15704c] focus:outline-none"
        >
          {devices.map((d) => (
            <option key={d.deviceId} value={d.deviceId}>
              {d.deviceId} — {d.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl border border-[#e4ebe7] bg-white" />
      ) : !result.enoughForForecast ? (
        <section className="rounded-2xl border border-[#8a5a2b]/25 bg-[#faf6f1] p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#8a5a2b]" />
            <div>
              <h2 className="text-base font-semibold text-[#102019]">
                Data belum cukup
              </h2>
              <p className="mt-1 text-sm text-[#5c3d1e]">
                Diperlukan minimal <strong>7 hari</strong> riwayat kedalaman muka
                air valid untuk menghitung tren linear dan uji galat MAE. Rentang
                saat ini:{' '}
                <strong className="font-mono tabular-nums">
                  {result.spanDays.toFixed(1)} hari
                </strong>{' '}
                ({result.totalPoints} pembacaan valid).
              </p>
            </div>
          </div>
        </section>
      ) : (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs">
              <p className="text-xs text-[#647b73]">
                Kemiringan regresi linear ({active.deviceId}
                {mode === 'demo' ? ' · SIMULASI' : ''})
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#102019] tabular-nums">
                {result.slopeCmPerDay !== null
                  ? `${result.slopeCmPerDay >= 0 ? '+' : ''}${result.slopeCmPerDay.toFixed(2)} cm/hr`
                  : 'Tidak dapat dihitung'}
              </p>
              <p className="mt-1 text-xs text-[#647b73]">
                Informasi tren tanpa peringatan. Rentang {result.spanDays.toFixed(1)} hari.
              </p>
            </div>

            <div className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs">
              <p className="text-xs text-[#647b73]">Jumlah data valid</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#102019] tabular-nums">
                {result.totalPoints} titik
              </p>
              <p className="mt-1 text-xs text-[#647b73]">
                Latih: <strong className="font-mono">{result.trainCount}</strong> ·
                Disisihkan (uji):{' '}
                <strong className="font-mono">{result.holdoutCount}</strong>
              </p>
            </div>

            <div className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs">
              <p className="text-xs text-[#647b73]">
                MAE uji pada data disisihkan (20% terakhir)
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#102019] tabular-nums">
                {result.maeCm === null
                  ? 'Tidak dapat dihitung'
                  : `${result.maeCm.toFixed(2)} cm`}
              </p>
              <p className="mt-1 text-xs text-[#8a5a2b]">
                Perkiraan sederhana, belum tervalidasi.
              </p>
            </div>
          </section>

          <SensorChart
            title={`Proyeksi muka air 3 hari (garis putus-putus cokelat)${mode === 'demo' ? ' · SIMULASI' : ''}`}
            unit="cm"
            color="#0e5b8c"
            invertY
            referenceLine={{
              value: 40,
              label: 'Acuan 40 cm (PP 57/2016)',
              color: '#8a5a2b',
            }}
            points={chartPoints}
            footnote={`Garis utuh = riwayat terbaru; garis putus-putus = perkiraan sederhana, belum tervalidasi (${result.totalPoints} titik, MAE data uji = ${result.maeCm === null ? '—' : `${result.maeCm.toFixed(2)} cm`}).`}
          />
        </>
      )}
    </div>
  );
}
