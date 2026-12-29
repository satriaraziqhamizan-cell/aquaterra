import {
  ArrowRight,
  ClipboardCheck,
  CloudRain,
  Compass,
  Cpu,
  Droplets,
  Eye,
  Gauge,
  LayoutDashboard,
  Radio,
  Server,
  ShieldCheck,
  Thermometer,
  TrendingUp,
  Waves,
  Wrench,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { APP_IDENTITY } from '../types';

interface LandingPageProps {
  onGoLogin: () => void;
  onOpenDemo: () => void;
  onGoPrivacy: () => void;
}

const SIX_STEPS = [
  {
    num: '01',
    title: 'Ukur',
    desc: 'Sensor di lapangan membaca kelembapan, kedalaman muka air, suhu tanah, dan curah hujan.',
    icon: Droplets,
  },
  {
    num: '02',
    title: 'Kirim',
    desc: 'Unit ESP32 mengirim pembacaan berformat JSON lewat HTTPS menggunakan kunci unik per perangkat.',
    icon: Radio,
  },
  {
    num: '03',
    title: 'Status Muka Air',
    desc: 'Server menilai kedalaman muka air terhadap batas 40 cm (PP No. 57 Tahun 2016): Dalam batas, Melewati batas, atau Tidak dapat dihitung.',
    icon: Gauge,
  },
  {
    num: '04',
    title: 'Ramal dan takar',
    desc: 'Data harian diubah menjadi Sisa Hari Aman sebelum muka air melewati 40 cm dan kebutuhan air per hektare.',
    icon: TrendingUp,
  },
  {
    num: '05',
    title: 'Rekomendasi',
    desc: 'Sistem memberi saran pemeriksaan berbasis aturan; tidak memutuskan buka/tutup sekat kanal.',
    icon: Compass,
  },
  {
    num: '06',
    title: 'Verifikasi lapangan',
    desc: 'Petugas mencatat foto, lokasi, hasil pengamatan, dan tindakan nyata. Hasil sekat kanal diuji dengan titik pembanding.',
    icon: ClipboardCheck,
  },
];

const USER_ROLES = [
  {
    title: 'Admin',
    desc: 'Mengelola persetujuan akun baru, perangkat ESP32, kunci akses, dan interval pengiriman data.',
    icon: ShieldCheck,
  },
  {
    title: 'Petugas Lapangan',
    desc: 'Memantau kondisi tiap titik sensor, membaca rekomendasi berbasis aturan, dan mengunggah verifikasi lapangan beserta foto pengamatan.',
    icon: Wrench,
  },
  {
    title: 'Tamu / Masyarakat',
    desc: 'Melihat ringkasan kondisi hidrologi gambut, peta perangkat, grafik sensor, dan panduan tanpa hak mengubah data.',
    icon: Eye,
  },
];

const PARAMETERS = [
  {
    title: 'Kelembapan tanah',
    unit: '%',
    sensor: 'Sensor kapasitif (GPIO34)',
    icon: Droplets,
  },
  {
    title: 'Kedalaman muka air',
    unit: 'cm',
    sensor: 'JSN-SR04T · positif = makin dalam',
    icon: Waves,
  },
  {
    title: 'Suhu tanah',
    unit: '°C',
    sensor: 'DS18B20 tahan air (GPIO4)',
    icon: Thermometer,
  },
  {
    title: 'Curah hujan',
    unit: 'mm',
    sensor: 'Tipping bucket (GPIO27)',
    icon: CloudRain,
  },
];

const ARCHITECTURE_FLOW = [
  { label: 'Sensor', sub: 'Tanah, air, suhu, hujan', icon: Droplets },
  { label: 'ESP32', sub: 'Buffer offline & NTP', icon: Cpu },
  { label: 'Server', sub: 'Express & PostgreSQL', icon: Server },
  { label: 'Dasbor', sub: 'Web responsif HP', icon: LayoutDashboard },
];

export function LandingPage({
  onGoLogin,
  onOpenDemo,
  onGoPrivacy,
}: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#f5f8f6] text-[#102019]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#e4ebe7] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <BrandLogo size="sm" />
            <span className="truncate text-base font-bold tracking-tight text-[#102019] whitespace-nowrap">
              {APP_IDENTITY.name}
            </span>
          </div>
          <button
            type="button"
            onClick={onGoLogin}
            className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#15704c] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0e4a33] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15704c]/40"
          >
            Masuk
          </button>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="border-b border-[#e4ebe7] bg-white">
          <div className="mx-auto max-w-4xl px-4 py-14 text-center sm:px-6 sm:py-20">
            <div className="mx-auto flex justify-center">
              <BrandLogo size="lg" className="h-20 w-20 sm:h-24 sm:w-24" />
            </div>
            <p className="mt-5 text-xs font-semibold text-[#8a5a2b]">
              Studi kasus {APP_IDENTITY.location} · {APP_IDENTITY.slogan}
            </p>
            <h1 className="mx-auto mt-3 max-w-3xl text-3xl font-bold tracking-tight text-[#102019] text-balance sm:text-5xl sm:leading-[1.12]">
              Pemantauan hidrologi gambut yang transparan dan terukur
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#435a52]">
              Menghubungkan pembacaan sensor ESP32 di lahan gambut ke satu dasbor
              web agar petugas dan admin mudah memantau muka air, kelembapan, serta
              mencatat verifikasi lapangan.
            </p>

            <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={onGoLogin}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#15704c] px-7 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0e4a33] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15704c]/40"
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={onOpenDemo}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#c9d5ce] bg-white px-7 text-sm font-semibold text-[#102019] transition-colors hover:border-[#15704c] hover:bg-[#f5f8f6] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15704c]/40"
              >
                Coba tanpa akun (untuk juri)
              </button>
            </div>
            <p className="mt-4 text-xs text-[#647b73]">
              Mode demo memakai data bertanda SIMULASI dan tidak mengubah database asli.
            </p>
          </div>
        </section>

        {/* Alur 6 Langkah */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-[#102019]">
              Alur 6 Langkah
            </h2>
            <p className="mt-1.5 text-sm text-[#435a52]">
              Dari pembacaan fisik di lahan gambut hingga verifikasi langsung oleh
              petugas di lapangan.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SIX_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <article
                  key={step.num}
                  className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#eff4f1] text-[#15704c]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-xs font-medium text-[#8a5a2b] tabular-nums">
                      {step.num}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-[#102019]">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#435a52]">
                    {step.desc}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Siapa Penggunanya */}
        <section className="border-y border-[#e4ebe7] bg-white">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold tracking-tight text-[#102019]">
                Siapa penggunanya
              </h2>
              <p className="mt-1.5 text-sm text-[#435a52]">
                Hak akses dibagi berdasarkan peran dan diperiksa di sisi server.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
              {USER_ROLES.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-[#e4ebe7] bg-[#f5f8f6] p-6"
                  >
                    <Icon className="h-6 w-6 text-[#15704c]" />
                    <h3 className="mt-4 text-base font-semibold text-[#102019]">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#435a52]">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Alat Kami */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-[#102019]">
              Alat kami
            </h2>
            <p className="mt-1.5 text-sm text-[#435a52]">
              Empat parameter hidrologi gambut yang dikirim berkala dari unit ESP32
              ke server dan ditampilkan di dasbor.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PARAMETERS.map((p) => {
              const Icon = p.icon;
              return (
                <div
                  key={p.title}
                  className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs"
                >
                  <div className="flex items-center justify-between text-[#15704c]">
                    <Icon className="h-5 w-5" />
                    <span className="font-mono text-xs font-medium text-[#8a5a2b]">
                      {p.unit}
                    </span>
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-[#102019]">
                    {p.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#647b73]">
                    {p.sensor}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Diagram aliran: Sensor -> ESP32 -> Server -> Dasbor */}
          <div className="mt-6 rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
            <h3 className="text-sm font-semibold text-[#102019]">
              Alur perangkat ke layar
            </h3>
            <div className="mt-5 grid grid-cols-1 items-center gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr]">
              {ARCHITECTURE_FLOW.map((node, index) => {
                const Icon = node.icon;
                return (
                  <div key={node.label} className="contents">
                    <div className="flex items-center gap-3 rounded-xl border border-[#e4ebe7] bg-[#f5f8f6] px-4 py-3.5">
                      <Icon className="h-5 w-5 shrink-0 text-[#15704c]" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#102019]">
                          {node.label}
                        </div>
                        <div className="text-xs text-[#647b73]">{node.sub}</div>
                      </div>
                    </div>
                    {index < ARCHITECTURE_FLOW.length - 1 && (
                      <div
                        className="flex justify-center text-[#8a5a2b]"
                        aria-hidden="true"
                      >
                        <ArrowRight className="h-5 w-5 rotate-90 md:rotate-0" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#e4ebe7] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-[#647b73] sm:flex-row sm:items-center sm:px-6">
          <div>
            <span className="font-semibold text-[#102019]">{APP_IDENTITY.name}</span>
            <span className="mx-2 text-[#c9d5ce]">·</span>
            <span>Prototipe penelitian, belum tervalidasi di lapangan.</span>
          </div>
          <button
            type="button"
            onClick={onGoPrivacy}
            className="min-h-[40px] font-medium text-[#15704c] hover:text-[#0e4a33] hover:underline"
          >
            Kebijakan Privasi
          </button>
        </div>
      </footer>
    </div>
  );
}
