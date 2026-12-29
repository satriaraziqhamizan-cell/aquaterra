import { useMemo, useState } from 'react';
import { ExternalLink, Flame, Info, RotateCcw } from 'lucide-react';
import {
  PFVI_CLASS_LABELS_ID,
  PFVI_REFERENCE,
  calculatePfvi,
  type PfviHazardClass,
} from '../../lib/pfvi';

function getClassTone(cls: PfviHazardClass) {
  switch (cls) {
    case 'Low':
      return { text: 'text-[#15704c]', bg: 'bg-[#eff6f2]', border: 'border-[#15704c]/25' };
    case 'Moderate':
      return { text: 'text-[#8a5a2b]', bg: 'bg-[#faf6f1]', border: 'border-[#8a5a2b]/25' };
    case 'High':
      return { text: 'text-[#b45309]', bg: 'bg-[#fffbeb]', border: 'border-[#b45309]/30' };
    case 'Extreme':
      return { text: 'text-[#b91c1c]', bg: 'bg-[#fef2f2]', border: 'border-[#b91c1c]/25' };
  }
}

export default function PfviPage() {
  const [prevPfvi, setPrevPfvi] = useState('0');
  const [maxAirTemp, setMaxAirTemp] = useState('');
  const [annualRain, setAnnualRain] = useState('');
  const [dailyRain, setDailyRain] = useState('');
  const [prevDailyRain, setPrevDailyRain] = useState('0');
  const [theta, setTheta] = useState('');

  const result = useMemo(() => {
    const parseNum = (raw: string): number | null => {
      if (raw.trim() === '') return null;
      const n = Number(raw);
      return Number.isFinite(n) ? n : null;
    };

    return calculatePfvi({
      prevPfvi: parseNum(prevPfvi),
      maxAirTempC: parseNum(maxAirTemp),
      annualRainfallMm: parseNum(annualRain),
      dailyRainfallMm: parseNum(dailyRain),
      prevDailyRainfallMm: parseNum(prevDailyRain),
      normalizedMoistureTheta: parseNum(theta),
    });
  }, [prevPfvi, maxAirTemp, annualRain, dailyRain, prevDailyRain, theta]);

  const handleLoadExample = () => {
    // Contoh uji rumus berbasis parameter Riau di jurnal (SIMULASI, bukan data Muaro Jambi)
    setPrevPfvi('120');
    setMaxAirTemp('33.0');
    setAnnualRain(String(PFVI_REFERENCE.riauExampleR0Mm));
    setDailyRain('0');
    setPrevDailyRain('0');
    setTheta('0.50');
  };

  const handleReset = () => {
    setPrevPfvi('0');
    setMaxAirTemp('');
    setAnnualRain('');
    setDailyRain('');
    setPrevDailyRain('0');
    setTheta('');
  };

  const tone = result.valid ? getClassTone(result.hazardClass) : null;

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-semibold text-[#8a5a2b]">
          Perhitungan manual / SIMULASI — bukan data sensor otomatis
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#102019]">
          Peat Fire Vulnerability Index (PFVI)
        </h1>
        <p className="mt-1 text-sm text-[#435a52]">
          Implementasi langsung Persamaan (1)–(4) dari jurnal Taufik dkk. (2023)
          untuk perhitungan manual dan keperluan penelitian.
        </p>
      </div>

      {/* Peringatan ilmiah jujur */}
      <section className="flex items-start gap-3 rounded-2xl border border-[#8a5a2b]/25 bg-[#faf6f1] p-5 text-xs leading-relaxed text-[#5c3d1e]">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#8a5a2b]" />
        <div className="space-y-1.5">
          <p>
            <strong>Belum aktif otomatis dari ESP32:</strong>{' '}
            {PFVI_REFERENCE.missingDataNote}
          </p>
          <p>
            <strong>Batas lokasi &amp; metode:</strong>{' '}
            {PFVI_REFERENCE.studyLocationNote} Jangan mengganti suhu udara (
            <code className="font-mono">T_m</code>) dengan suhu tanah DS18B20, dan
            jangan memasukkan kelembapan kapasitif mentah langsung sebagai{' '}
            <code className="font-mono">&theta;</code>.
          </p>
        </div>
      </section>

      {/* Kalkulator Manual */}
      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#102019]">
              Kalkulator PFVI Harian (Manual)
            </h2>
            <p className="text-xs text-[#647b73]">
              Isi seluruh parameter dari sumber terukur. Rentang indeks 0–300.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleLoadExample}
              className="min-h-[38px] rounded-lg border border-[#c9d5ce] bg-white px-3 text-xs font-semibold text-[#102019] hover:border-[#15704c]"
            >
              Isi contoh uji (Riau, SIMULASI)
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#e4ebe7] bg-white px-3 text-xs font-medium text-[#435a52] hover:text-[#102019]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-[#435a52]">
              PFVI<sup>t-1</sup> (0–300)
            </label>
            <input
              type="number"
              step="any"
              min={0}
              max={300}
              value={prevPfvi}
              onChange={(e) => setPrevPfvi(e.target.value)}
              placeholder="0 = tanah jenuh"
              className="mt-1 w-full rounded-xl border border-[#c9d5ce] bg-white px-3 py-2.5 font-mono text-sm text-[#102019] focus:border-[#15704c] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#435a52]">
              Suhu udara maks T<sub>m</sub> (&deg;C)
            </label>
            <input
              type="number"
              step="any"
              value={maxAirTemp}
              onChange={(e) => setMaxAirTemp(e.target.value)}
              placeholder="mis. 33.0 (bukan suhu tanah)"
              className="mt-1 w-full rounded-xl border border-[#c9d5ce] bg-white px-3 py-2.5 font-mono text-sm text-[#102019] focus:border-[#15704c] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#435a52]">
              Hujan tahunan R<sub>0</sub> (mm/tahun)
            </label>
            <input
              type="number"
              step="any"
              min={1}
              value={annualRain}
              onChange={(e) => setAnnualRain(e.target.value)}
              placeholder="contoh Riau: 2500"
              className="mt-1 w-full rounded-xl border border-[#c9d5ce] bg-white px-3 py-2.5 font-mono text-sm text-[#102019] focus:border-[#15704c] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#435a52]">
              Hujan harian R<sup>t</sup> (mm/hari)
            </label>
            <input
              type="number"
              step="any"
              min={0}
              value={dailyRain}
              onChange={(e) => setDailyRain(e.target.value)}
              placeholder="mis. 0"
              className="mt-1 w-full rounded-xl border border-[#c9d5ce] bg-white px-3 py-2.5 font-mono text-sm text-[#102019] focus:border-[#15704c] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#435a52]">
              Hujan kemarin R<sup>t-1</sup> (mm/hari)
            </label>
            <input
              type="number"
              step="any"
              min={0}
              value={prevDailyRain}
              onChange={(e) => setPrevDailyRain(e.target.value)}
              placeholder="ambang 5,1 mm/hari"
              className="mt-1 w-full rounded-xl border border-[#c9d5ce] bg-white px-3 py-2.5 font-mono text-sm text-[#102019] focus:border-[#15704c] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#435a52]">
              Fraksi lembap ternormalisasi &theta;<sup>t</sup> (0–1)
            </label>
            <input
              type="number"
              step="0.01"
              min={0}
              max={1}
              value={theta}
              onChange={(e) => setTheta(e.target.value)}
              placeholder="mis. 0.50 (bukan % mentah)"
              className="mt-1 w-full rounded-xl border border-[#c9d5ce] bg-white px-3 py-2.5 font-mono text-sm text-[#102019] focus:border-[#15704c] focus:outline-none"
            />
          </div>
        </div>

        {/* Hasil */}
        {!result.valid ? (
          <div className="mt-6 rounded-xl border border-[#e4ebe7] bg-[#f5f8f6] p-5 text-sm text-[#435a52]">
            <p className="font-semibold text-[#102019]">
              {result.hazardLabelId}
            </p>
            <p className="mt-1 text-xs">{result.reason}</p>
          </div>
        ) : (
          <div className={`mt-6 rounded-xl border p-5 ${tone!.border} ${tone!.bg}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#435a52]">
                  Hasil PFVI<sup>t</sup> (SIMULASI / perhitungan manual)
                </p>
                <div className="mt-1 flex flex-wrap items-baseline gap-3">
                  <span className="font-mono text-3xl font-bold text-[#102019] tabular-nums">
                    {result.pfvi.toFixed(2)}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-sm font-semibold ${tone!.text}`}
                  >
                    <Flame className="h-4 w-4" />
                    {result.hazardLabelId}
                  </span>
                </div>
                {result.rawPfvi !== result.pfvi && (
                  <p className="mt-1 text-xs text-[#647b73]">
                    Nilai sebelum pembatasan rentang 0–300:{' '}
                    <span className="font-mono">{result.rawPfvi.toFixed(2)}</span>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-4 text-right font-mono text-xs tabular-nums">
                <div>
                  <div className="font-sans text-[11px] text-[#647b73]">DF</div>
                  <div className="font-semibold text-[#102019]">
                    {result.df.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-[#647b73]">
                    RF {result.isFirstRainyDay ? '(hr 1)' : ''}
                  </div>
                  <div className="font-semibold text-[#102019]">
                    {result.rf.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-[#647b73]">WTF</div>
                  <div className="font-semibold text-[#102019]">
                    {result.wtf.toFixed(2)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Persamaan & Kelas Bahaya dari Jurnal */}
      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-[#102019]">
          Persamaan (1)–(4) dari Jurnal
        </h2>
        <div className="mt-3 space-y-2 font-mono text-xs text-[#102019]">
          <p className="rounded-lg bg-[#f5f8f6] px-3 py-2">
            (1) PFVI^t = PFVI^(t-1) + DF^t - RF^t - WTF^t
          </p>
          <p className="rounded-lg bg-[#f5f8f6] px-3 py-2">
            (2) DF^t = (300 - PFVI^(t-1)) &times; ((0.4982 &middot; e^(0.0905&middot;T_m + 1.6096) - 4.268) &times; 10^-3) / (1 + 10.88 &middot; e^(-0.001736&middot;R_0))
          </p>
          <p className="rounded-lg bg-[#f5f8f6] px-3 py-2">
            (3) RF^t = R^t - 5.1 (hari hujan ke-1, R^t &ge; 5.1) | R^t (hujan lanjutan, R^(t-1) &ge; 5.1) | 0 (R^t &lt; 5.1)
          </p>
          <p className="rounded-lg bg-[#f5f8f6] px-3 py-2">
            (4) WTF^t = 5.67 - 0.116 &times; ((1 - &theta;^t) &times; 300)
          </p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          {(['Low', 'Moderate', 'High', 'Extreme'] as PfviHazardClass[]).map((cls) => {
            const ct = getClassTone(cls);
            return (
              <div
                key={cls}
                className={`rounded-xl border px-3 py-2 font-medium ${ct.border} ${ct.bg} ${ct.text}`}
              >
                {PFVI_CLASS_LABELS_ID[cls]}
              </div>
            );
          })}
        </div>

        <p className="mt-4 text-xs leading-relaxed text-[#647b73]">
          Sumber: <strong className="text-[#102019]">{PFVI_REFERENCE.citation}</strong>{' '}
          <a
            href={PFVI_REFERENCE.doiUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-[#15704c] hover:underline"
          >
            {PFVI_REFERENCE.doiUrl}
            <ExternalLink className="h-3 w-3" />
          </a>
        </p>
      </section>
    </div>
  );
}
