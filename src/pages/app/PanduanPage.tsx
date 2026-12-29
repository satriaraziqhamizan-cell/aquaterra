import { APP_IDENTITY } from '../../types';

export default function PanduanPage() {
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#102019]">
          Panduan Penggunaan &amp; Teknis
        </h1>
        <p className="mt-1 text-sm text-[#435a52]">
          Ringkasan cara membaca data {APP_IDENTITY.name}, aturan status muka air
          (PP No. 57 Tahun 2016), dan pengingat keselamatan pemasangan sensor ESP32.
        </p>
      </div>

      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-[#102019]">
          1. Membaca kedalaman muka air &amp; PP 57/2016
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#435a52]">
          Nilai <code>water_table_depth</code> diukur dalam sentimeter di bawah
          permukaan gambut (angka positif berarti muka air makin dalam). Pada grafik
          muka air disediakan garis acuan <strong>40 cm</strong> berdasarkan PP 57/2016
          sebagai batas pemantauan.
        </p>
      </section>

      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-[#102019]">
          2. Status kedalaman muka air
        </h2>
        <ul className="mt-3 space-y-1.5 text-sm text-[#435a52]">
          <li><strong className="font-mono">&le; 40 cm</strong> · Dalam batas</li>
          <li><strong className="font-mono">&gt; 40 cm</strong> · Melewati batas</li>
          <li><strong className="font-mono">null / rusak</strong> · Tidak dapat dihitung</li>
        </ul>
        <p className="mt-3 text-xs leading-relaxed text-[#647b73]">
          Sumber: PP No. 57 Tahun 2016 (batas 0,4 m fungsi budi daya) dan Wösten
          dkk. (2008), <code>https://doi.org/10.1016/j.catena.2007.07.010</code>{' '}
          (studi Kalimantan Tengah, bukan Jambi). Status <strong>Dalam batas</strong>{' '}
          tidak berarti bebas risiko kebakaran.
        </p>
      </section>

      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-[#102019]">
          3. Membaca sisa hari, kebutuhan air, dan uji sekat
        </h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[#435a52]">
          <li>
            <strong>Sisa Hari &amp; Air</strong>: datangi titik paling atas lebih
            dulu. Siaga berarti tersisa 7 sampai 14 hari, Awas kurang dari 7 hari.
          </li>
          <li>
            <strong>Kebutuhan air</strong>: kalikan angka m³ per hektare dengan luas
            petak untuk memperkirakan air yang perlu disiapkan.
          </li>
          <li>
            <strong>Uji Sekat</strong>: pilih titik bersekat, titik serupa tanpa
            sekat, dan tanggal pemasangan. Perlu tujuh hari data sebelum dan sesudah.
          </li>
        </ul>
      </section>

      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-[#102019]">
          4. Deteksi offline &amp; batas keputusan
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#435a52]">
          Unit ESP32 otomatis ditandai <strong>offline</strong> apabila tidak mengirim
          data selama lebih dari <strong>3× interval pengiriman</strong>. Seluruh
          rekomendasi bersifat saran pemeriksaan lapangan — sistem tidak memutuskan
          pembukaan atau penutupan sekat kanal.
        </p>
      </section>

      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-[#102019]">
          5. Wiring, keselamatan &amp; kalibrasi ESP32
        </h2>
        <ul className="mt-3 space-y-1.5 font-mono text-xs text-[#435a52]">
          <li>Kelembapan kapasitif → GPIO34 (ADC1; kalibrasi DRY_ADC / WET_ADC)</li>
          <li>DS18B20 (suhu tanah) → GPIO4 (tambahkan resistor pull-up 4,7 kΩ ke 3,3V)</li>
          <li>Tipping bucket (hujan) → GPIO27 (INPUT_PULLUP; kalibrasi MM_PER_TIP)</li>
          <li>JSN-SR04T → TRIG GPIO5, ECHO GPIO18 (WAJIB pembagi tegangan 5V → 3,3V!)</li>
        </ul>
        <p className="mt-3 text-xs leading-relaxed text-[#435a52]">
          Gunakan pembagi tegangan <code>R1 = 1 kΩ</code> / <code>R2 = 2 kΩ</code>{' '}
          (atau <code>10 kΩ</code> / <code>20 kΩ</code>) pada pin ECHO JSN-SR04T
          agar tegangan turun ke sekitar 3,33 V. Perhatikan jarak minimum (zona buta)
          JSN-SR04T ±20–25 cm saat menentukan tinggi pemasangan{' '}
          <code>SENSOR_HEIGHT_CM</code>.
        </p>
        <p className="mt-3 text-xs text-[#647b73]">
          Firmware lengkap tersedia di{' '}
          <code>firmware/esp32/gambut_sentinel/</code>, panduan perakitan di{' '}
          <code>firmware/esp32/WIRING_DAN_KALIBRASI.md</code>, dan simulator API
          bertanda <strong>SIMULASI</strong> di{' '}
          <code>scripts/simulate-device.ts</code>. Simpan kredensial WiFi dan{' '}
          <code>X-Device-Key</code> hanya di <code>secrets.h</code> (diabaikan Git).
        </p>
      </section>

      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-[#102019]">
          6. Panduan kalibrasi gravimetri kelembapan gambut
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#435a52]">
          Sensor kelembapan kapasitif hanya memberi <strong>nilai ADC mentah</strong>{' '}
          dan <strong>indeks relatif (belum dikalibrasi untuk gambut)</strong>. Untuk
          mengubahnya menjadi kadar air sebenarnya per perangkat, gunakan uji
          gravimetri oven:
        </p>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-[#435a52]">
          <li>Catat nilai ADC mentah (0–4095) di titik pemasangan sensor.</li>
          <li>Ambil sampel gambut di dekat sensor lalu timbang <strong>berat basah</strong> (gram).</li>
          <li>Keringkan sampel hingga berat konstan, lalu timbang <strong>berat kering</strong> (gram).</li>
          <li>
            Hitung:{' '}
            <code className="font-mono text-xs font-semibold text-[#102019]">
              kadar air (% basis kering) = (berat basah - berat kering) / berat kering &times; 100
            </code>
          </li>
          <li>
            Masukkan titik kalibrasi (ADC mentah, berat basah, berat kering) pada menu{' '}
            <strong>Sensor</strong>. Nilai kadar air gambut basis kering{' '}
            <strong>bisa lebih dari 100%</strong>.
          </li>
        </ol>
      </section>
    </div>
  );
}
