import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { SensorChart } from '../../components/SensorChart';
import {
  INITIAL_DEMO_CALIBRATIONS,
  getDemoHistory,
  type HistoryPoint,
} from '../../data/demoSimulation';
import {
  computeGravimetricMoisturePct,
  computeRainfall7d,
  computeWaterTableTrend,
} from '../../lib/analytics';
import { authFetch } from '../../lib/firebase';
import {
  DemoDeviceReading,
  DemoScenario,
  MoistureCalibrationItem,
  UserRole,
} from '../../types';

interface SensorPageProps {
  mode: 'demo' | 'auth';
  role?: UserRole;
  devices: DemoDeviceReading[];
  scenario?: DemoScenario;
}

const RANGES: Array<{ id: '24h' | '7d' | '30d'; label: string }> = [
  { id: '24h', label: '24 jam' },
  { id: '7d', label: '7 hari' },
  { id: '30d', label: '30 hari' },
];

export default function SensorPage({
  mode,
  role = 'tamu',
  devices,
  scenario = 'normal',
}: SensorPageProps) {
  const [selectedDeviceId, setSelectedDeviceId] = useState(
    devices[0]?.deviceId ?? ''
  );
  const [range, setRange] = useState<'24h' | '7d' | '30d'>('7d');
  const [points, setPoints] = useState<HistoryPoint[]>([]);
  const [history30d, setHistory30d] = useState<HistoryPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // State titik kalibrasi gravimetri per perangkat
  const [calibrations, setCalibrations] = useState<MoistureCalibrationItem[]>(
    mode === 'demo' ? INITIAL_DEMO_CALIBRATIONS : []
  );
  const [calLoading, setCalLoading] = useState(false);
  const [calError, setCalError] = useState<string | null>(null);
  const [calMessage, setCalMessage] = useState<string | null>(null);

  const [adcInput, setAdcInput] = useState('');
  const [wetInput, setWetInput] = useState('');
  const [dryInput, setDryInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activeDevice =
    devices.find((d) => d.deviceId === selectedDeviceId) ?? devices[0] ?? null;
  const activeDeviceId = activeDevice?.deviceId ?? '';
  const canEditCalibration = role === 'admin' || role === 'petugas';

  useEffect(() => {
    if (!activeDeviceId) {
      setPoints([]);
      return;
    }

    if (mode === 'demo') {
      setPoints(getDemoHistory(activeDeviceId, scenario, range));
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    authFetch(
      `/api/readings?device_id=${encodeURIComponent(activeDeviceId)}&range=${range}`
    )
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? 'Gagal memuat riwayat sensor.');
        if (!cancelled) {
          const ordered = [...(data.readings as HistoryPoint[])].sort(
            (a, b) =>
              new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime()
          );
          setPoints(ordered);
        }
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
  }, [mode, activeDeviceId, scenario, range]);

  // Selalu muat riwayat 30 hari untuk menghitung tren muka air, apa pun rentang grafik yang dipilih
  useEffect(() => {
    if (!activeDeviceId) {
      setHistory30d([]);
      return;
    }

    if (mode === 'demo') {
      setHistory30d(getDemoHistory(activeDeviceId, scenario, '30d'));
      return;
    }

    if (range === '30d') {
      setHistory30d(points);
      return;
    }

    let cancelled = false;
    authFetch(
      `/api/readings?device_id=${encodeURIComponent(activeDeviceId)}&range=30d`
    )
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) {
          const ordered = [...(data.readings as HistoryPoint[])].sort(
            (a, b) =>
              new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime()
          );
          setHistory30d(ordered);
        }
      })
      .catch(() => {
        // Jangan timpa error grafik utama; tren akan memakai riwayat yang ada
      });

    return () => {
      cancelled = true;
    };
  }, [mode, activeDeviceId, scenario, range, points]);

  useEffect(() => {
    if (!activeDeviceId) return;
    if (mode === 'demo') return;

    let cancelled = false;
    setCalLoading(true);
    setCalError(null);
    authFetch(`/api/calibrations?device_id=${encodeURIComponent(activeDeviceId)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error ?? 'Gagal memuat titik kalibrasi.');
        }
        if (!cancelled) {
          setCalibrations((data.calibrations as MoistureCalibrationItem[]) ?? []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setCalError(
            err instanceof Error ? err.message : 'Gagal memuat titik kalibrasi.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setCalLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mode, activeDeviceId]);

  const deviceCalibrations = useMemo(
    () => calibrations.filter((c) => c.deviceId === activeDeviceId),
    [calibrations, activeDeviceId]
  );

  const previewMoisturePct = useMemo(() => {
    const wet = Number(wetInput);
    const dry = Number(dryInput);
    if (!wetInput || !dryInput || !Number.isFinite(wet) || !Number.isFinite(dry)) {
      return null;
    }
    return computeGravimetricMoisturePct(wet, dry);
  }, [wetInput, dryInput]);

  const rainSummary = useMemo(
    () =>
      range === '24h'
        ? null
        : computeRainfall7d(
            points.map((p) => ({ recordedAt: p.recordedAt, value: p.rainfall }))
          ),
    [points, range]
  );

  const trendSummary = useMemo(
    () =>
      computeWaterTableTrend(
        history30d.map((p) => ({
          recordedAt: p.recordedAt,
          value: p.waterTableDepth,
        }))
      ),
    [history30d]
  );

  const maxMoistureVal = useMemo(() => {
    const vals = points
      .map((p) => p.soilMoisture)
      .filter((v): v is number => v !== null && Number.isFinite(v));
    if (vals.length === 0) return 100;
    return Math.max(100, Math.ceil(Math.max(...vals) / 20) * 20);
  }, [points]);

  const handleAddCalibration = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeDeviceId) return;
    setCalError(null);
    setCalMessage(null);

    const adcRaw = Number(adcInput);
    const wetG = Number(wetInput);
    const dryG = Number(dryInput);

    if (!Number.isInteger(adcRaw) || adcRaw < 0 || adcRaw > 4095) {
      setCalError('Nilai ADC mentah harus bilangan bulat antara 0 sampai 4095.');
      return;
    }
    if (!Number.isFinite(wetG) || wetG <= 0) {
      setCalError('Berat basah harus lebih dari 0 gram.');
      return;
    }
    if (!Number.isFinite(dryG) || dryG <= 0) {
      setCalError('Berat kering harus lebih dari 0 gram.');
      return;
    }
    if (wetG < dryG) {
      setCalError('Berat basah tidak boleh lebih kecil dari berat kering.');
      return;
    }

    const computedPct = computeGravimetricMoisturePct(wetG, dryG);
    if (computedPct === null) {
      setCalError('Nilai berat basah/kering tidak dapat dihitung.');
      return;
    }

    if (mode === 'demo') {
      const next: MoistureCalibrationItem = {
        id: Date.now(),
        deviceId: activeDeviceId,
        sampledAt: new Date().toISOString(),
        adcRaw,
        wetWeightG: wetG,
        dryWeightG: dryG,
        gravimetricPct: computedPct,
        notes: notesInput.trim() || null,
        authorName: 'Pengguna Demo',
        authorEmail: 'demo@gambut-sentinel.id',
        isSimulated: true,
      };
      setCalibrations((prev) => [next, ...prev]);
      setAdcInput('');
      setWetInput('');
      setDryInput('');
      setNotesInput('');
      setCalMessage(
        `Titik kalibrasi SIMULASI ditambahkan (${computedPct.toFixed(1)}% basis kering).`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await authFetch('/api/calibrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          device_id: activeDeviceId,
          adc_raw: adcRaw,
          wet_weight_g: wetG,
          dry_weight_g: dryG,
          notes: notesInput.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? 'Gagal menyimpan titik kalibrasi.');
      }
      const saved = data.calibration as MoistureCalibrationItem;
      setCalibrations((prev) => [saved, ...prev]);
      setAdcInput('');
      setWetInput('');
      setDryInput('');
      setNotesInput('');
      setCalMessage(
        `Titik kalibrasi tersimpan (${saved.gravimetricPct.toFixed(1)}% basis kering).`
      );
    } catch (err) {
      setCalError(
        err instanceof Error ? err.message : 'Gagal menyimpan titik kalibrasi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCalibration = async (id: number) => {
    setCalError(null);
    setCalMessage(null);
    if (mode === 'demo') {
      setCalibrations((prev) => prev.filter((c) => c.id !== id));
      setCalMessage('Titik kalibrasi SIMULASI dihapus.');
      return;
    }
    try {
      const res = await authFetch(`/api/calibrations/${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? 'Gagal menghapus titik kalibrasi.');
      }
      setCalibrations((prev) => prev.filter((c) => c.id !== id));
      setCalMessage('Titik kalibrasi dihapus.');
    } catch (err) {
      setCalError(
        err instanceof Error ? err.message : 'Gagal menghapus titik kalibrasi.'
      );
    }
  };

  const formatLabel = (iso: string) => {
    const d = new Date(iso);
    if (range === '24h') {
      return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
  };

  const formatFull = (iso: string) =>
    new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });

  if (!activeDevice) {
    return (
      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-[#102019]">Monitoring Sensor</h1>
        <p className="mt-2 text-sm text-[#435a52]">
          Belum ada perangkat terdaftar untuk menampilkan grafik sensor.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#102019]">
            Monitoring Sensor {mode === 'demo' ? '(SIMULASI)' : ''}
          </h1>
          <p className="mt-1 text-sm text-[#435a52]">
            Kedalaman muka air (batas 40 cm PP 57/2016), kelembapan relatif &amp;
            ADC mentah (belum dikalibrasi untuk gambut), curah hujan, dan suhu tanah.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Pilih perangkat"
            value={activeDeviceId}
            onChange={(e) => setSelectedDeviceId(e.target.value)}
            className="min-h-[44px] rounded-xl border border-[#e4ebe7] bg-white px-3 text-sm font-medium text-[#102019] focus:border-[#15704c] focus:outline-none"
          >
            {devices.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.deviceId} — {d.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-xl bg-[#eff4f1] p-1">
            {RANGES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRange(r.id)}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  range === r.id
                    ? 'bg-white text-[#102019] shadow-xs'
                    : 'text-[#435a52] hover:text-[#102019]'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Ringkasan informasi hujan & tren (tanpa peringatan) */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs">
          <p className="text-xs text-[#647b73]">
            Tren muka air 30 hari (regresi linear seluruh titik valid · informasi saja)
          </p>
          <p className="mt-1 font-mono text-lg font-semibold text-[#102019] tabular-nums">
            {trendSummary.enoughData && trendSummary.slopeCmPerDay !== null
              ? `${trendSummary.slopeCmPerDay >= 0 ? '+' : ''}${trendSummary.slopeCmPerDay.toFixed(2)} cm / hari`
              : 'Data belum cukup'}
          </p>
          <p className="mt-1 text-xs text-[#647b73]">
            {trendSummary.enoughData
              ? `${trendSummary.label} · ${trendSummary.pointCount} titik (${trendSummary.spanDays.toFixed(1)} hari). Tanpa peringatan.`
              : `Hanya ditampilkan jika riwayat >= 7 hari (${trendSummary.spanDays.toFixed(1)} dari 7 hari, ${trendSummary.pointCount} titik valid).`}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs">
          <p className="text-xs text-[#647b73]">
            {(rainSummary?.coveredDays ?? activeDevice.rainfall7dDays) === 7
              ? 'Total hujan 7 hari'
              : 'Total hujan (cakupan belum 7 hari)'}
          </p>
          <p className="mt-1 font-mono text-lg font-semibold text-[#102019] tabular-nums">
            {(rainSummary ? rainSummary.totalMm : activeDevice.rainfall7d) === null
              ? 'Tidak dapat dihitung'
              : `${(rainSummary ? rainSummary.totalMm! : activeDevice.rainfall7d!).toFixed(1)} mm`}
          </p>
          <p className="mt-1 text-xs text-[#647b73]">
            Cakupan:{' '}
            <strong>
              {rainSummary ? rainSummary.label : activeDevice.rainfall7dLabel}
            </strong>
            {mode === 'demo' ? ' · SIMULASI' : ''}
          </p>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#b91c1c]/25 bg-[#fef2f2] px-4 py-3 text-sm text-[#991b1b]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-2xl border border-[#e4ebe7] bg-white"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <SensorChart
            title={`Kedalaman muka air (cm)${mode === 'demo' ? ' · SIMULASI' : ''}`}
            unit="cm"
            color="#0e5b8c"
            invertY
            referenceLine={{
              value: 40,
              label: 'Acuan 40 cm (PP 57/2016)',
              color: '#8a5a2b',
            }}
            points={points.map((p) => ({
              label: formatLabel(p.recordedAt),
              fullTime: formatFull(p.recordedAt),
              value: p.waterTableDepth,
            }))}
            footnote="Positif = makin dalam di bawah permukaan tanah. Nilai null ditampilkan sebagai celah."
          />

          <SensorChart
            title={`Curah hujan (mm)${mode === 'demo' ? ' · SIMULASI' : ''}`}
            unit="mm"
            color="#15704c"
            variant="bar"
            points={points.map((p) => ({
              label: formatLabel(p.recordedAt),
              fullTime: formatFull(p.recordedAt),
              value: p.rainfall,
            }))}
            footnote="Akumulasi hujan sejak kiriman sebelumnya (tipping bucket GPIO27)."
          />

          <SensorChart
            title={`Kelembapan tanah — indeks relatif (%)${mode === 'demo' ? ' · SIMULASI' : ''}`}
            unit="%"
            color="#15704c"
            yMinOverride={0}
            yMaxOverride={maxMoistureVal}
            points={points.map((p) => ({
              label: formatLabel(p.recordedAt),
              fullTime: formatFull(p.recordedAt),
              value: p.soilMoisture,
            }))}
            footnote="Belum dikalibrasi untuk gambut. Tanpa status atau peringatan. Nilai basis kering dapat > 100%."
          />

          <SensorChart
            title={`Kelembapan tanah — ADC mentah (GPIO34)${mode === 'demo' ? ' · SIMULASI' : ''}`}
            unit="ADC"
            color="#435a52"
            yMinOverride={0}
            yMaxOverride={4095}
            points={points.map((p) => ({
              label: formatLabel(p.recordedAt),
              fullTime: formatFull(p.recordedAt),
              value: p.soilMoistureAdc,
            }))}
            footnote="Nilai mentah 12-bit ESP32 (0–4095). Belum dikalibrasi untuk gambut. Tanpa status atau peringatan."
          />

          <div className="lg:col-span-2">
            <SensorChart
              title={`Suhu tanah (°C) — data saja${mode === 'demo' ? ' · SIMULASI' : ''}`}
              unit="°C"
              color="#647b73"
              points={points.map((p) => ({
                label: formatLabel(p.recordedAt),
                fullTime: formatFull(p.recordedAt),
                value: p.soilTemperature,
              }))}
              footnote="Sensor DS18B20 pada GPIO4. Ditampilkan sebagai data pengukuran saja tanpa status atau peringatan."
            />
          </div>
        </div>
      )}

      {/* Panduan & Input Kalibrasi Gravimetri per Perangkat */}
      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[#102019]">
            Kalibrasi Gravimetri Kelembapan Gambut — {activeDeviceId}
            {mode === 'demo' ? ' (SIMULASI)' : ''}
          </h2>
          <p className="text-xs leading-relaxed text-[#435a52]">
            Rumus:{' '}
            <code className="font-mono font-semibold text-[#102019]">
              kadar air (% basis kering) = (berat basah - berat kering) / berat
              kering &times; 100
            </code>
            . Pada lahan gambut, nilai kadar air basis kering sering{' '}
            <strong>melebihi 100%</strong> sehingga validasi input tidak dibatasi
            100%.
          </p>
        </div>

        {calError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-[#b91c1c]/25 bg-[#fef2f2] px-4 py-2.5 text-xs text-[#991b1b]"
          >
            {calError}
          </div>
        )}
        {calMessage && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-[#15704c]/25 bg-[#eff6f2] px-4 py-2.5 text-xs text-[#15704c]"
          >
            {calMessage}
          </div>
        )}

        {canEditCalibration ? (
          <form
            onSubmit={(e) => void handleAddCalibration(e)}
            className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-[#e4ebe7] bg-[#f5f8f6] p-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <div>
              <label className="block text-xs font-medium text-[#435a52]">
                ADC mentah (0–4095)
              </label>
              <input
                type="number"
                required
                min={0}
                max={4095}
                step={1}
                value={adcInput}
                onChange={(e) => setAdcInput(e.target.value)}
                placeholder="mis. 1920"
                className="mt-1 w-full rounded-lg border border-[#c9d5ce] bg-white px-3 py-2 font-mono text-sm text-[#102019] focus:border-[#15704c] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#435a52]">
                Berat basah (g)
              </label>
              <input
                type="number"
                required
                min={0.01}
                step="any"
                value={wetInput}
                onChange={(e) => setWetInput(e.target.value)}
                placeholder="mis. 162"
                className="mt-1 w-full rounded-lg border border-[#c9d5ce] bg-white px-3 py-2 font-mono text-sm text-[#102019] focus:border-[#15704c] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#435a52]">
                Berat kering (g)
              </label>
              <input
                type="number"
                required
                min={0.01}
                step="any"
                value={dryInput}
                onChange={(e) => setDryInput(e.target.value)}
                placeholder="mis. 45"
                className="mt-1 w-full rounded-lg border border-[#c9d5ce] bg-white px-3 py-2 font-mono text-sm text-[#102019] focus:border-[#15704c] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#435a52]">
                Catatan (opsional)
              </label>
              <input
                type="text"
                maxLength={500}
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder="Lokasi/kedalaman sampel"
                className="mt-1 w-full rounded-lg border border-[#c9d5ce] bg-white px-3 py-2 text-sm text-[#102019] focus:border-[#15704c] focus:outline-none"
              />
            </div>
            <div className="flex flex-col justify-end">
              {previewMoisturePct !== null && (
                <p className="mb-1 text-[11px] text-[#435a52]">
                  Hasil:{' '}
                  <strong className="font-mono text-[#102019]">
                    {previewMoisturePct.toFixed(1)}%
                  </strong>{' '}
                  basis kering
                </p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[40px] rounded-lg bg-[#15704c] px-4 text-xs font-semibold text-white hover:bg-[#0e4a33] disabled:opacity-50"
              >
                {submitting ? 'Menyimpan...' : 'Simpan titik kalibrasi'}
              </button>
            </div>
          </form>
        ) : (
          <p className="mt-3 text-xs text-[#647b73]">
            Mode Tamu hanya dapat melihat titik kalibrasi. Penambahan titik
            kalibrasi dilakukan oleh Admin atau Petugas Lapangan.
          </p>
        )}

        <div className="mt-4 overflow-x-auto">
          {calLoading ? (
            <div className="h-24 animate-pulse rounded-xl bg-[#f5f8f6]" />
          ) : deviceCalibrations.length === 0 ? (
            <p className="py-5 text-center text-xs text-[#647b73]">
              Belum ada titik kalibrasi gravimetri untuk perangkat {activeDeviceId}.
            </p>
          ) : (
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e4ebe7] bg-[#f5f8f6] font-medium text-[#435a52]">
                  <th className="px-4 py-2.5">Tanggal</th>
                  <th className="px-4 py-2.5 text-right">ADC mentah</th>
                  <th className="px-4 py-2.5 text-right">Berat basah (g)</th>
                  <th className="px-4 py-2.5 text-right">Berat kering (g)</th>
                  <th className="px-4 py-2.5 text-right">
                    Kadar air (% basis kering)
                  </th>
                  <th className="px-4 py-2.5">Catatan</th>
                  {(role === 'admin' || mode === 'demo') && (
                    <th className="px-3 py-2.5 text-right">Aksi</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eff4f1]">
                {deviceCalibrations.map((c) => (
                  <tr key={c.id} className="hover:bg-[#f5f8f6]">
                    <td className="px-4 py-2.5 font-mono text-[#435a52] tabular-nums">
                      {new Date(c.sampledAt).toLocaleDateString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {c.adcRaw}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {c.wetWeightG.toFixed(1)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {c.dryWeightG.toFixed(1)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#102019] tabular-nums">
                      {c.gravimetricPct.toFixed(1)}%
                    </td>
                    <td className="px-4 py-2.5 text-[#435a52]">
                      {c.notes || '—'}
                      {c.isSimulated ? ' [SIMULASI]' : ''}
                    </td>
                    {(role === 'admin' || mode === 'demo') && (
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDeleteCalibration(c.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#647b73] hover:bg-[#fef2f2] hover:text-[#b91c1c]"
                          aria-label="Hapus titik kalibrasi"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
