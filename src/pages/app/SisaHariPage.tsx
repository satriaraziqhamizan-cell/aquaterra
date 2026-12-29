import { useState } from 'react';
import { Info } from 'lucide-react';
import { SensorChart, type ChartPoint } from '../../components/SensorChart';
import { StatusSisaHariBadge } from '../../components/StatusSisaHariBadge';
import {
  geserTanggal,
  HIDROLOGI,
  teksSisaHari,
  urutkanPrioritas,
} from '../../lib/hidrologi';
import { HidrologiPerangkat } from '../../types';

interface SisaHariPageProps {
  mode: 'demo' | 'auth';
  items: HidrologiPerangkat[];
  loading?: boolean;
}

function tampilTanggal(tanggal: string, lengkap = false): string {
  return new Date(`${tanggal}T00:00:00Z`).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: lengkap ? 'numeric' : undefined,
    timeZone: 'UTC',
  });
}

function buatTitikGrafik({ harian, hidrologi }: HidrologiPerangkat): ChartPoint[] {
  const titik: ChartPoint[] = harian.slice(-14).map((x) => ({
    label: tampilTanggal(x.tanggal),
    fullTime: tampilTanggal(x.tanggal, true),
    value: x.mukaAir,
  }));
  const { ramal } = hidrologi;
  if (
    ramal.sisaHari !== null &&
    ramal.sisaHari > 0 &&
    ramal.lajuSurut !== null &&
    ramal.kedalaman !== null &&
    ramal.tanggalTerakhir !== null
  ) {
    const n = Math.min(HIDROLOGI.hariProyeksi, Math.ceil(ramal.sisaHari));
    for (let k = 1; k <= n; k++) {
      titik.push({
        label: `+${k} hr`,
        fullTime: tampilTanggal(geserTanggal(ramal.tanggalTerakhir, k), true),
        value: ramal.kedalaman + ramal.lajuSurut * k,
        forecast: true,
      });
    }
  }
  return titik;
}

export default function SisaHariPage({ mode, items, loading = false }: SisaHariPageProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-[#e4ebe7]" />
        <div className="h-64 animate-pulse rounded-2xl border border-[#e4ebe7] bg-white" />
      </div>
    );
  }

  const urut = urutkanPrioritas(items);
  const aktif = urut.find((x) => x.device.deviceId === selectedId) ?? urut[0];

  if (!aktif) {
    return (
      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-[#102019]">Sisa Hari &amp; Kebutuhan Air</h1>
        <p className="mt-2 text-sm text-[#435a52]">Belum ada perangkat terdaftar.</p>
      </section>
    );
  }

  const { ramal, takar, dayaSimpan } = aktif.hidrologi;
  const sim = mode === 'demo' ? ' · SIMULASI' : '';
  const dalam = ramal.kedalaman;
  const laju = ramal.lajuSurut;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold text-[#8a5a2b]">
          Perkiraan, belum tervalidasi di lapangan
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#102019]">
          Sisa Hari &amp; Kebutuhan Air {mode === 'demo' ? '(SIMULASI)' : ''}
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-[#435a52]">
          Berapa hari lagi muka air melewati 40 cm bila tidak turun hujan, dan
          berapa air yang dibutuhkan untuk mengembalikannya.
        </p>
      </div>

      <section className="overflow-hidden rounded-2xl border border-[#e4ebe7] bg-white shadow-xs">
        <div className="border-b border-[#e4ebe7] px-6 py-4">
          <h2 className="text-base font-semibold text-[#102019]">Urutan prioritas</h2>
          <p className="text-xs text-[#647b73]">
            Sisa hari terpendek lebih dulu, lalu kebutuhan air terbesar. Pilih
            satu titik untuk melihat rinciannya.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e4ebe7] text-xs font-medium text-[#435a52]">
                <th className="px-6 py-3">Titik</th>
                <th className="px-4 py-3 text-right">Sisa Hari Aman</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Muka air</th>
                <th className="px-4 py-3 text-right">Laju surut</th>
                <th className="px-4 py-3 text-right">Kebutuhan air kini</th>
                <th className="px-6 py-3 text-right">
                  Bila {HIDROLOGI.hariProyeksi} hari tanpa hujan
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eff4f1]">
              {urut.map(({ device, hidrologi: h }, i) => {
                const dipilih = device.deviceId === aktif.device.deviceId;
                return (
                  <tr key={device.deviceId}>
                    <td className="px-6 py-2">
                      <button
                        type="button"
                        aria-pressed={dipilih}
                        onClick={() => setSelectedId(device.deviceId)}
                        className="min-h-[44px] text-left hover:underline"
                      >
                        <span
                          className={`block font-semibold ${dipilih ? 'text-[#15704c]' : 'text-[#102019]'}`}
                        >
                          {i + 1}. {device.deviceId}
                        </span>
                        <span className="block text-xs text-[#647b73]">{device.name}</span>
                      </button>
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-sm font-semibold whitespace-nowrap tabular-nums">
                      {teksSisaHari(h.ramal)}
                    </td>
                    <td className="px-4 py-2">
                      <StatusSisaHariBadge status={h.ramal.status} />
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-xs whitespace-nowrap tabular-nums">
                      {h.ramal.kedalaman === null ? 'null' : `${h.ramal.kedalaman.toFixed(1)} cm`}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-xs whitespace-nowrap tabular-nums">
                      {h.ramal.lajuSurut === null
                        ? '—'
                        : `${h.ramal.lajuSurut.toFixed(2)} cm/hari`}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-xs whitespace-nowrap tabular-nums">
                      {h.takar ? `${Math.round(h.takar.m3PerHa)} m³/ha` : '—'}
                    </td>
                    <td className="px-6 py-2 text-right font-mono text-xs tabular-nums">
                      {h.takar?.m3PerHaProyeksi == null
                        ? '—'
                        : `${Math.round(h.takar.m3PerHaProyeksi)} m³/ha`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <h2 className="text-lg font-bold text-[#102019]">
        {aktif.device.deviceId} · {aktif.device.name}
      </h2>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs">
          <p className="text-xs text-[#647b73]">Sisa Hari Aman{sim}</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#102019] tabular-nums">
            {teksSisaHari(ramal)}
          </p>
          <div className="mt-1">
            <StatusSisaHariBadge status={ramal.status} />
          </div>
          <p className="mt-1 text-xs text-[#647b73]">
            {ramal.rentangHari && ramal.sisaHari !== null && ramal.sisaHari <= 60
              ? ramal.rentangHari[1] === null
                ? `Paling cepat ${ramal.rentangHari[0].toFixed(1)} hari`
                : `Rentang ${ramal.rentangHari[0].toFixed(1)} sampai ${ramal.rentangHari[1].toFixed(1)} hari`
              : ramal.keterangan}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs">
          <p className="text-xs text-[#647b73]">Laju surut{sim}</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#102019] tabular-nums">
            {laju === null ? '—' : `${laju.toFixed(2)} cm/hari`}
          </p>
          <p className="mt-1 text-xs text-[#647b73]">
            Dari {ramal.jumlahData} data harian terakhir
            {laju !== null && laju < 0 ? '. Negatif berarti muka air naik.' : ''}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs">
          <p className="text-xs text-[#647b73]">Kebutuhan air kini{sim}</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#102019] tabular-nums">
            {takar === null ? '—' : `${Math.round(takar.m3PerHa)} m³/ha`}
          </p>
          <p className="mt-1 text-xs text-[#647b73]">
            {takar === null
              ? 'Tidak dapat dihitung'
              : takar.m3PerHa > 0
                ? `Setara ${takar.kekuranganMm.toFixed(1)} mm air`
                : takar.m3PerHaProyeksi !== null && takar.m3PerHaProyeksi > 0
                  ? `Menjadi ${Math.round(takar.m3PerHaProyeksi)} m³/ha bila ${HIDROLOGI.hariProyeksi} hari tanpa hujan`
                  : 'Muka air masih dalam batas 40 cm'}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs">
          <p className="text-xs text-[#647b73]">Daya simpan air, Sy{sim}</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#102019] tabular-nums">
            {dayaSimpan.sy.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-[#647b73]">
            {dayaSimpan.dariData
              ? `Dipelajari dari ${dayaSimpan.kejadian} kejadian hujan`
              : `Nilai awal, baru ada ${dayaSimpan.kejadian} dari ${HIDROLOGI.minKejadianHujan} kejadian hujan`}
          </p>
        </div>
      </section>

      <SensorChart
        title={`Muka air 14 hari terakhir dan ramalannya${sim}`}
        unit="cm"
        color="#0e5b8c"
        invertY
        referenceLine={{
          value: 40,
          label: 'Batas 40 cm (PP 57/2016)',
          color: '#b91c1c',
          labelAlign: 'start',
        }}
        points={buatTitikGrafik(aktif)}
        footnote="Garis utuh = data harian; garis putus-putus = ramalan bila tidak turun hujan. Sumbu ke bawah berarti muka air makin dalam."
      />

      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-[#102019]">Cara angka ini dihitung</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[#435a52]">
          <li>
            Laju surut adalah median kemiringan seluruh pasangan hari
            (Theil-Sen), sehingga satu bacaan keliru tidak mengubah hasilnya
            {laju === null ? '.' : <>: <code className="font-mono text-xs text-[#102019]">{laju.toFixed(2)} cm/hari</code>.</>}
          </li>
          <li>
            Sisa Hari Aman = (40 − kedalaman) ÷ laju surut
            {dalam !== null && laju !== null && ramal.sisaHari ? (
              <>
                :{' '}
                <code className="font-mono text-xs text-[#102019]">
                  (40 − {dalam.toFixed(1)}) ÷ {laju.toFixed(2)} = {ramal.sisaHari.toFixed(1)} hari
                </code>
              </>
            ) : null}
            .
          </li>
          <li>
            Kebutuhan air = Sy × (kedalaman − 40) × 100
            {dalam !== null && takar && takar.m3PerHa > 0 ? (
              <>
                :{' '}
                <code className="font-mono text-xs text-[#102019]">
                  {dayaSimpan.sy.toFixed(3)} × ({dalam.toFixed(1)} − 40) × 100 ={' '}
                  {Math.round(takar.m3PerHa)} m³/ha
                </code>
              </>
            ) : (
              <>. Hasilnya nol selama muka air belum lebih dalam dari 40 cm</>
            )}
            .
          </li>
        </ol>
      </section>

      <section className="flex items-start gap-3 rounded-2xl border border-[#8a5a2b]/25 bg-[#faf6f1] p-5 text-sm leading-relaxed text-[#5c3d1e]">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#8a5a2b]" />
        <p>
          Kebutuhan air adalah jumlah paling sedikit karena belum memasukkan air
          yang lolos kembali ke kanal. Sesudah hujan besar, laju surut dapat
          terbaca terlalu cepat sehingga sisa hari terbaca terlalu pendek.
        </p>
      </section>
    </div>
  );
}
