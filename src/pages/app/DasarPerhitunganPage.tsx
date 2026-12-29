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

      {/* Sumber Acuan */}
      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-[#102019]">
          3. Sumber acuan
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
            <strong className="text-[#102019]">
              Taufik, M.; Haikal, M.; Widyastuti, M.T.; Arif, C.; Santikayasa, I.P. (2023). The Impact of Rewetting Peatland on Fire Hazard in Riau, Indonesia. Sustainability 2023, 15, 2169.
            </strong>{' '}
            —{' '}
            <a
              href="https://doi.org/10.3390/su15032169"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#15704c] hover:text-[#0e4a33] hover:underline"
            >
              https://doi.org/10.3390/su15032169
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <span className="block text-xs text-[#647b73]">
              Catatan: dasar Persamaan (1)–(4) pada menu <strong>PFVI (Riset)</strong>.
              Hanya tersedia sebagai kalkulator manual/simulasi karena sensor ESP32
              belum mengukur suhu udara maksimum (T<sub>m</sub>), curah hujan tahunan
              lokal (R<sub>0</sub>) belum ditentukan, dan kelembapan sensor belum
              ternormalisasi ke &theta; (0–1). Studi dilakukan di Riau, bukan Muaro Jambi.
            </span>
          </li>
        </ul>
      </section>

      {/* Keterbatasan */}
      <section className="flex items-start gap-3 rounded-2xl border border-[#8a5a2b]/25 bg-[#faf6f1] p-5 text-sm leading-relaxed text-[#5c3d1e]">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#8a5a2b]" />
        <div className="space-y-1.5">
          <h2 className="font-semibold text-[#102019]">4. Keterbatasan</h2>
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
