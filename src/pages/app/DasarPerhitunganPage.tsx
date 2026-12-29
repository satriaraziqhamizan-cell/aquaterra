import { AlertTriangle, CheckCircle2, ExternalLink, HelpCircle, Info } from 'lucide-react';
import { WATER_TABLE_REFERENCES } from '../../lib/waterStatus';

export default function DasarPerhitunganPage() {
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#102019]">
          Dasar Perhitungan
        </h1>
        <p className="mt-1 text-sm text-[#435a52]">
          Aturan status, satuan pengukuran, sumber acuan, dan keterbatasan data
          pada sistem pemantauan GAMBUT-SENTINEL.
        </p>
      </div>

      {/* Aturan Status */}
      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-[#102019]">
          1. Aturan status kedalaman muka air
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#435a52]">
          Sistem tidak menggunakan skor komposit atau bobot buatan sendiri. Satu
          fungsi status yang sama digunakan di server, dasbor, peta, dan mode demo:
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[500px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e4ebe7] bg-[#f5f8f6] text-xs font-medium text-[#435a52]">
                <th className="px-4 py-3">Kondisi kedalaman muka air</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eff4f1]">
              <tr>
                <td className="px-4 py-3 font-mono text-xs tabular-nums">
                  &le; {WATER_TABLE_REFERENCES.limitCm} cm
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#15704c]">
                    <CheckCircle2 className="h-4 w-4" />
                    Dalam batas
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-[#435a52]">
                  Kedalaman muka air berada pada atau lebih dangkal dari 0,4 m di
                  bawah permukaan gambut.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-mono text-xs tabular-nums">
                  &gt; {WATER_TABLE_REFERENCES.limitCm} cm
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#b91c1c]">
                    <AlertTriangle className="h-4 w-4" />
                    Melewati batas
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-[#435a52]">
                  Kedalaman muka air lebih dalam dari 0,4 m di bawah permukaan
                  gambut.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-mono text-xs">
                  kosong (null) / sensor rusak
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#435a52]">
                    <HelpCircle className="h-4 w-4" />
                    Tidak dapat dihitung
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-[#435a52]">
                  Data kosong tidak pernah dianggap nol (0 cm).
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Satuan & Parameter */}
      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-[#102019]">
          2. Satuan pengukuran parameter
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[500px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e4ebe7] bg-[#f5f8f6] text-xs font-medium text-[#435a52]">
                <th className="px-4 py-3">Parameter</th>
                <th className="px-4 py-3">Satuan</th>
                <th className="px-4 py-3">Keterangan &amp; status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eff4f1] text-xs text-[#435a52]">
              <tr>
                <td className="px-4 py-3 font-medium text-[#102019]">
                  Kedalaman muka air
                </td>
                <td className="px-4 py-3 font-mono">cm</td>
                <td className="px-4 py-3">
                  Diukur di bawah permukaan gambut; angka positif berarti muka air
                  semakin dalam. Memakai batas acuan 40 cm.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#102019]">
                  Kelembapan tanah
                </td>
                <td className="px-4 py-3 font-mono">% &amp; ADC</td>
                <td className="px-4 py-3">
                  Menampilkan nilai ADC mentah (0–4095) dan indeks relatif dengan
                  label <strong>belum dikalibrasi untuk gambut</strong>. Tanpa status
                  atau peringatan. Kalibrasi gravimetri memakai{' '}
                  <code className="font-mono">(basah - kering) / kering &times; 100</code>{' '}
                  dan hasilnya boleh <strong>&gt; 100%</strong>.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#102019]">
                  Suhu tanah
                </td>
                <td className="px-4 py-3 font-mono">&deg;C</td>
                <td className="px-4 py-3">
                  Ditampilkan sebagai data pengukuran saja tanpa status atau
                  peringatan.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#102019]">
                  Curah hujan &amp; cakupan 7 hari
                </td>
                <td className="px-4 py-3 font-mono">mm</td>
                <td className="px-4 py-3">
                  Jumlah hujan sejak kiriman sebelumnya. Total 7 hari selalu
                  disertai cakupan hari valid (mis. <em>data 2 dari 7 hari</em>) dan
                  tidak disebut total 7 hari jika belum lengkap.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#102019]">
                  Tren &amp; prediksi linear
                </td>
                <td className="px-4 py-3 font-mono">cm/hari</td>
                <td className="px-4 py-3">
                  Regresi linear dari seluruh titik valid; ditampilkan hanya jika
                  riwayat &ge; 7 hari sebagai informasi tanpa peringatan. Prediksi 3
                  hari berlabel <strong>perkiraan sederhana, belum tervalidasi</strong>{' '}
                  dan menampilkan jumlah data serta MAE uji dari 20% data terbaru
                  yang disisihkan.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Ramal, Takar, Uji */}
      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-[#102019]">
          3. Sisa Hari Aman, kebutuhan air, dan uji sekat
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#435a52]">
          Ketiganya berupa besaran fisik yang dapat diperiksa dengan mistar ukur
          dan penakar hujan. d adalah kedalaman muka air dalam cm dan r adalah laju
          surut dalam cm per hari.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e4ebe7] text-xs font-medium text-[#435a52]">
                <th className="px-4 py-3">Besaran</th>
                <th className="px-4 py-3">Rumus</th>
                <th className="px-4 py-3">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eff4f1] text-xs text-[#435a52]">
              <tr>
                <td className="px-4 py-3 font-medium text-[#102019]">Laju surut (r)</td>
                <td className="px-4 py-3 font-mono">median (d&#11388; − d&#7522;) ÷ (j − i)</td>
                <td className="px-4 py-3">Median kemiringan seluruh pasangan hari (Theil-Sen) dari tujuh data harian terakhir. Satu nilai harian adalah median bacaan hari itu.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#102019]">Sisa Hari Aman</td>
                <td className="px-4 py-3 font-mono">(40 − d) ÷ r</td>
                <td className="px-4 py-3">Dengan anggapan tidak turun hujan. Aman bila lebih dari 14 hari atau muka air tidak surut, Siaga 7 sampai 14 hari, Awas kurang dari 7 hari, dan Terlewati bila d lebih dari 40 cm.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#102019]">Daya simpan air (Sy)</td>
                <td className="px-4 py-3 font-mono">hujan ÷ (kenaikan muka air + surut harian biasa)</td>
                <td className="px-4 py-3">Median dari paling sedikit tiga kejadian hujan 10 mm ke atas. Sebelum tersedia, dipakai nilai awal 0,15.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#102019]">Kebutuhan air</td>
                <td className="px-4 py-3 font-mono">Sy × (d − 40) × 100</td>
                <td className="px-4 py-3">Dalam m³ per hektare. Contoh: 0,15 × (55 − 40) × 100 = 225 m³/ha. Belum memasukkan air yang lolos kembali ke kanal.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#102019]">Uji sekat</td>
                <td className="px-4 py-3 font-mono">(r sebelum − r sesudah) titik tindakan − (r sebelum − r sesudah) titik pembanding</td>
                <td className="px-4 py-3">Tujuh hari sebelum dan sesudah sekat dipasang, lalu dinyatakan sebagai hari yang diperoleh.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-[#647b73]">
          Angka 14 hari mengikuti jeda ukur manual dalam Peraturan Menteri LHK No.
          P.15 Tahun 2017. Rumus sisa hari baru diperiksa pada data terbitan satu
          lokasi di Sumatera Selatan (Kartiwa dkk., 2026) dan belum diuji di Jambi.
          Regresi linear di menu Prediksi adalah hitungan terpisah untuk 3 hari ke
          depan, sehingga angkanya dapat berbeda.
        </p>
      </section>

      {/* Sumber Acuan */}
      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-[#102019]">
          4. Sumber acuan
        </h2>
        <ul className="mt-3 space-y-3 text-sm leading-relaxed text-[#435a52]">
          <li>
            <strong className="text-[#102019]">
              {WATER_TABLE_REFERENCES.regulationTitle}
            </strong>{' '}
            — {WATER_TABLE_REFERENCES.regulationDetail}
          </li>
          <li>
            <strong className="text-[#102019]">
              {WATER_TABLE_REFERENCES.paperCitation}
            </strong>{' '}
            —{' '}
            <a
              href={WATER_TABLE_REFERENCES.paperUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#15704c] hover:text-[#0e4a33] hover:underline"
            >
              {WATER_TABLE_REFERENCES.paperUrl}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <span className="block text-xs text-[#647b73]">
              Catatan lokasi: {WATER_TABLE_REFERENCES.paperNote}
            </span>
          </li>
          <li>
            <strong className="text-[#102019]">Kartiwa dkk. (2026)</strong> —{' '}
            <a
              href="https://doi.org/10.3390/fire9010024"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#15704c] hover:text-[#0e4a33] hover:underline"
            >
              https://doi.org/10.3390/fire9010024
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <span className="block text-xs text-[#647b73]">Data harian muka air dan hujan untuk memeriksa rumus sisa hari.</span>
          </li>
          <li>
            <strong className="text-[#102019]">Kurnianto dkk. (2026)</strong> —{' '}
            <a
              href="https://doi.org/10.1016/j.ejrh.2026.103185"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#15704c] hover:text-[#0e4a33] hover:underline"
            >
              https://doi.org/10.1016/j.ejrh.2026.103185
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <span className="block text-xs text-[#647b73]">Dasar nilai awal daya simpan air 0,15 (Pulau Padang, Riau).</span>
          </li>
        </ul>
      </section>

      {/* Keterbatasan */}
      <section className="flex items-start gap-3 rounded-2xl border border-[#8a5a2b]/25 bg-[#faf6f1] p-5 text-sm leading-relaxed text-[#5c3d1e]">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#8a5a2b]" />
        <div className="space-y-1.5">
          <h2 className="font-semibold text-[#102019]">5. Keterbatasan</h2>
          <p>{WATER_TABLE_REFERENCES.limitationNote}</p>
          <p className="text-xs">
            Sistem ini juga tidak memutuskan pembukaan atau penutupan sekat kanal
            secara otomatis. Data demo dan simulator selalu ditandai{' '}
            <strong>SIMULASI</strong>.
          </p>
        </div>
      </section>
    </div>
  );
}
