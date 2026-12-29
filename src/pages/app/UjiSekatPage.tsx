import { useState } from 'react';
import { Info } from 'lucide-react';
import { DEMO_TINDAKAN } from '../../data/demoSimulation';
import {
  geserTanggal,
  HIDROLOGI,
  hitungUjiTindakan,
  tanggalWib,
  type DataHarian,
} from '../../lib/hidrologi';
import { DemoScenario, HidrologiPerangkat, SCENARIO_LABELS } from '../../types';

interface UjiSekatPageProps {
  mode: 'demo' | 'auth';
  items: HidrologiPerangkat[];
  scenario: DemoScenario;
  onOpenContoh?: () => void;
}

const WARNA_TINDAKAN = '#0e5b8c';
const WARNA_PEMBANDING = '#8a5a2b';
/** Di bawah ini selisih laju dianggap belum terbaca (cm/hari). */
const PENGARUH_TERBACA = 0.1;

function tampilTanggal(tanggal: string): string {
  return new Date(`${tanggal}T00:00:00Z`).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  });
}

function GrafikBanding({
  tindakan,
  pembanding,
  tanggal,
}: {
  tindakan: DataHarian[];
  pembanding: DataHarian[];
  tanggal: string;
}) {
  const n = HIDROLOGI.jumlahHari;
  const hari = Array.from({ length: 2 * n + 1 }, (_, i) => geserTanggal(tanggal, i - n));
  const ambil = (data: DataHarian[]) => {
    const peta = new Map(data.map((x) => [x.tanggal, x.mukaAir]));
    return hari.map((t) => peta.get(t) ?? null);
  };
  const a = ambil(tindakan);
  const b = ambil(pembanding);
  const semua = [...a, ...b].filter((v): v is number => v !== null);
  if (semua.length < 2) return null;

  const W = 640;
  const H = 240;
  const kiri = 44;
  const kanan = 16;
  const atas = 26;
  const bawah = 30;
  const min = Math.max(0, Math.floor(Math.min(...semua, HIDROLOGI.batasCm) - 3));
  const max = Math.ceil(Math.max(...semua, HIDROLOGI.batasCm) + 3);
  const x = (i: number) => kiri + (i / (hari.length - 1)) * (W - kiri - kanan);
  const y = (v: number) => atas + ((v - min) / (max - min)) * (H - atas - bawah);
  const garis = (data: Array<number | null>) => {
    let sambung = false;
    return data
      .map((v, i) => {
        if (v === null) {
          sambung = false;
          return '';
        }
        const perintah = `${sambung ? 'L' : 'M'} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
        sambung = true;
        return perintah;
      })
      .join(' ');
  };

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="mt-3 h-auto w-full"
      role="img"
      aria-label="Grafik muka air titik tindakan dan titik pembanding, tujuh hari sebelum dan sesudah tindakan"
    >
      {[0, 0.5, 1].map((t) => {
        const v = min + t * (max - min);
        return (
          <g key={t}>
            <line x1={kiri} x2={W - kanan} y1={y(v)} y2={y(v)} stroke="#e4ebe7" />
            <text x={kiri - 8} y={y(v) + 4} textAnchor="end" className="fill-[#647b73] font-mono text-[10px]">
              {v.toFixed(0)}
            </text>
          </g>
        );
      })}
      <line x1={kiri} x2={W - kanan} y1={y(40)} y2={y(40)} stroke="#b91c1c" strokeDasharray="5 4" />
      <text x={kiri + 6} y={y(40) - 5} className="fill-[#b91c1c] text-[10px] font-semibold">
        Batas 40 cm
      </text>
      <line x1={x(n)} x2={x(n)} y1={atas - 6} y2={H - bawah} stroke="#435a52" strokeWidth="1.5" />
      <text x={x(n)} y={atas - 11} textAnchor="middle" className="fill-[#435a52] text-[10px] font-semibold">
        Tindakan {tampilTanggal(tanggal)}
      </text>
      <path d={garis(b)} fill="none" stroke={WARNA_PEMBANDING} strokeWidth="2.3" strokeDasharray="7 4" />
      <path d={garis(a)} fill="none" stroke={WARNA_TINDAKAN} strokeWidth="2.6" />
      {[0, n, 2 * n].map((i) => (
        <text
          key={i}
          x={x(i)}
          y={H - 10}
          textAnchor={i === 0 ? 'start' : i === n ? 'middle' : 'end'}
          className="fill-[#647b73] text-[10px]"
        >
          {tampilTanggal(hari[i])}
        </text>
      ))}
    </svg>
  );
}

function fmt(v: number | null): string {
  return v === null ? '—' : `${v.toFixed(2)} cm/hari`;
}

export default function UjiSekatPage({
  mode,
  items,
  scenario,
  onOpenContoh,
}: UjiSekatPageProps) {
  const id = items.map((x) => x.device.deviceId);
  const awal = mode === 'demo' ? DEMO_TINDAKAN : null;
  const [idTindakan, setIdTindakan] = useState(awal?.titikTindakan ?? id[0] ?? '');
  const [idPembanding, setIdPembanding] = useState(awal?.titikPembanding ?? id[1] ?? '');
  const [tanggal, setTanggal] = useState(() =>
    tanggalWib(new Date(Date.now() - (awal?.hariLalu ?? 10) * 24 * 3600 * 1000))
  );

  const tindakan = items.find((x) => x.device.deviceId === idTindakan) ?? items[0];
  const pembanding =
    items.find((x) => x.device.deviceId === idPembanding) ?? items[1];
  const tanpaContoh = mode === 'demo' && scenario !== 'awal_kemarau';

  const kepala = (
    <div>
      <p className="text-xs font-semibold text-[#8a5a2b]">
        Perkiraan, belum tervalidasi di lapangan
      </p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#102019]">
        Uji Sekat Kanal {mode === 'demo' ? '(SIMULASI)' : ''}
      </h1>
      <p className="mt-1 max-w-3xl text-sm text-[#435a52]">
        Apakah sekat benar-benar memperlambat surutnya air? Titik bersekat
        dibandingkan dengan titik serupa yang tidak diberi sekat, tujuh hari
        sebelum dan sesudahnya.
      </p>
    </div>
  );

  if (!tindakan || !pembanding) {
    return (
      <div className="space-y-6">
        {kepala}
        <section className="rounded-2xl border border-[#e4ebe7] bg-white p-8 text-center text-sm text-[#435a52]">
          Uji ini memerlukan paling sedikit dua titik pantau.
        </section>
      </div>
    );
  }

  if (tanpaContoh) {
    return (
      <div className="space-y-6">
        {kepala}
        <section className="rounded-2xl border border-[#e4ebe7] bg-white p-8 text-center">
          <p className="text-sm text-[#435a52]">
            Skenario {SCENARIO_LABELS[scenario]} tidak memuat pemasangan sekat.
            Contohnya ada di skenario {SCENARIO_LABELS.awal_kemarau}.
          </p>
          {onOpenContoh && (
            <button
              type="button"
              onClick={onOpenContoh}
              className="mt-4 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#15704c] px-5 text-sm font-semibold text-white hover:bg-[#0e4a33]"
            >
              Buka contoh sekat (SIMULASI)
            </button>
          )}
        </section>
      </div>
    );
  }

  const samaTitik = tindakan.device.deviceId === pembanding.device.deviceId;
  const uji = hitungUjiTindakan(tindakan.harian, pembanding.harian, tanggal);
  const terbaca = uji.pengaruh !== null && uji.pengaruh >= PENGARUH_TERBACA;
  const adaHujan =
    Math.max(uji.hujanSesudah.tindakan, uji.hujanSesudah.pembanding) >= HIDROLOGI.hujanKejadianMm;
  const kelasInput =
    'mt-1.5 min-h-[44px] w-full rounded-xl border border-[#e4ebe7] bg-white px-3 text-sm focus:border-[#15704c] focus:outline-none';

  return (
    <div className="space-y-6">
      {kepala}

      <section className="grid grid-cols-1 gap-4 rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs sm:grid-cols-3">
        <label className="block text-xs font-medium text-[#435a52]">
          Titik tindakan (bersekat)
          <select
            value={tindakan.device.deviceId}
            onChange={(e) => setIdTindakan(e.target.value)}
            className={kelasInput}
          >
            {items.map(({ device }) => (
              <option key={device.deviceId} value={device.deviceId}>
                {device.deviceId} — {device.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-medium text-[#435a52]">
          Titik pembanding (tanpa sekat)
          <select
            value={pembanding.device.deviceId}
            onChange={(e) => setIdPembanding(e.target.value)}
            className={kelasInput}
          >
            {items.map(({ device }) => (
              <option key={device.deviceId} value={device.deviceId}>
                {device.deviceId} — {device.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-medium text-[#435a52]">
          Tanggal sekat dipasang
          <input
            type="date"
            value={tanggal}
            max={tanggalWib(new Date())}
            onChange={(e) => e.target.value && setTanggal(e.target.value)}
            className={kelasInput}
          />
        </label>
      </section>

      {samaTitik || !uji.dapatDihitung ? (
        <section className="rounded-2xl border border-[#8a5a2b]/25 bg-[#faf6f1] p-6">
          <h2 className="text-base font-semibold text-[#102019]">Belum dapat dihitung</h2>
          <p className="mt-1 text-sm text-[#5c3d1e]">
            {samaTitik
              ? 'Pilih titik pembanding yang berbeda dari titik tindakan.'
              : uji.alasan}
          </p>
        </section>
      ) : (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs">
              <p className="text-xs text-[#647b73]">Hari yang diperoleh</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#102019] tabular-nums">
                {uji.hariDiperoleh === null
                  ? '—'
                  : `${uji.hariDiperoleh >= 0 ? '+' : ''}${uji.hariDiperoleh.toFixed(1)} hari`}
              </p>
              <p className="mt-1 text-xs text-[#647b73]">
                {uji.hariDiperoleh === null
                  ? uji.alasan
                  : 'Tambahan waktu sebelum muka air melewati 40 cm'}
              </p>
            </div>
            <div className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs">
              <p className="text-xs text-[#647b73]">Pengaruh sekat pada laju surut</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#102019] tabular-nums">
                {fmt(uji.pengaruh)}
              </p>
              <p className="mt-1 text-xs text-[#647b73]">
                Positif berarti air surut lebih lambat
              </p>
            </div>
            <div className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs">
              <p className="text-xs text-[#647b73]">Kesimpulan</p>
              <p
                className={`mt-1 text-base font-semibold ${terbaca ? 'text-[#15704c]' : 'text-[#8a5a2b]'}`}
              >
                {terbaca ? 'Sekat memperlambat surut' : 'Pengaruh sekat belum terbaca'}
              </p>
              <p className="mt-1 text-xs text-[#647b73]">
                {terbaca
                  ? 'Bandingkan lagi secara berkala untuk mengenali sekat yang rusak.'
                  : 'Periksa kondisi sekat dan kecocokan titik pembanding.'}
              </p>
            </div>
          </section>

          <section className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs">
            <h2 className="text-sm font-semibold text-[#102019]">
              Kedalaman muka air (cm){mode === 'demo' ? ' · SIMULASI' : ''}
            </h2>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#435a52]">
              <span className="inline-flex items-center gap-2">
                <svg width="22" height="6" aria-hidden="true">
                  <line x1="0" x2="22" y1="3" y2="3" stroke={WARNA_TINDAKAN} strokeWidth="2.6" />
                </svg>
                Titik tindakan {tindakan.device.deviceId}
              </span>
              <span className="inline-flex items-center gap-2">
                <svg width="22" height="6" aria-hidden="true">
                  <line x1="0" x2="22" y1="3" y2="3" stroke={WARNA_PEMBANDING} strokeWidth="2.3" strokeDasharray="7 4" />
                </svg>
                Titik pembanding {pembanding.device.deviceId}
              </span>
            </div>
            <GrafikBanding
              tindakan={tindakan.harian}
              pembanding={pembanding.harian}
              tanggal={tanggal}
            />
          </section>

          <section className="overflow-hidden rounded-2xl border border-[#e4ebe7] bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#e4ebe7] text-xs font-medium text-[#435a52]">
                    <th className="px-6 py-3">Laju surut</th>
                    <th className="px-4 py-3 text-right">Sebelum</th>
                    <th className="px-4 py-3 text-right">Sesudah</th>
                    <th className="px-6 py-3 text-right">Berkurang</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eff4f1]">
                  {[
                    { nama: `Titik tindakan ${tindakan.device.deviceId}`, l: uji.lajuTindakan },
                    { nama: `Titik pembanding ${pembanding.device.deviceId}`, l: uji.lajuPembanding },
                  ].map(({ nama, l }) => (
                    <tr key={nama}>
                      <td className="px-6 py-3 font-medium text-[#102019]">{nama}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{fmt(l.sebelum)}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{fmt(l.sesudah)}</td>
                      <td className="px-6 py-3 text-right font-mono text-xs tabular-nums">
                        {fmt(l.sebelum! - l.sesudah!)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-[#e4ebe7] px-6 py-4 text-xs leading-relaxed text-[#435a52]">
              Pengaruh sekat = berkurangnya laju di titik tindakan dikurangi
              berkurangnya laju di titik pembanding. Tanpa sekat, laju di titik
              tindakan diperkirakan {fmt(uji.lajuTanpaTindakan)}.
            </p>
          </section>
        </>
      )}

      <section className="flex items-start gap-3 rounded-2xl border border-[#8a5a2b]/25 bg-[#faf6f1] p-5 text-sm leading-relaxed text-[#5c3d1e]">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#8a5a2b]" />
        <p>
          {adaHujan
            ? `Turun hujan sesudah tindakan (${uji.hujanSesudah.tindakan.toFixed(1)} mm dan ${uji.hujanSesudah.pembanding.toFixed(1)} mm), sehingga hasil ini perlu dibaca hati-hati. `
            : ''}
          Satu pasang titik belum cukup sebagai bukti. Sistem tidak memutuskan
          pembukaan atau penutupan sekat kanal.
        </p>
      </section>
    </div>
  );
}
