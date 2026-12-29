import { ArrowLeft } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { APP_IDENTITY } from '../types';

interface PrivacyPageProps {
  onBack: () => void;
}

export function PrivacyPage({ onBack }: PrivacyPageProps) {
  return (
    <div className="min-h-screen bg-[#f5f8f6] text-[#102019]">
      <header className="border-b border-[#e4ebe7] bg-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" />
            <span className="text-base font-bold text-[#102019]">
              {APP_IDENTITY.name}
            </span>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl px-3 text-sm font-medium text-[#435a52] hover:bg-[#f5f8f6] hover:text-[#102019]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <article className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-[#102019]">
            Kebijakan Privasi
          </h1>
          <p className="mt-2 text-xs text-[#647b73]">
            Terakhir diperbarui: tahap pengembangan awal (prototipe penelitian) ·{' '}
            {APP_IDENTITY.location}
          </p>

          <div className="mt-6 space-y-5 text-sm leading-relaxed text-[#435a52]">
            <section>
              <h2 className="text-base font-semibold text-[#102019]">
                1. Status aplikasi
              </h2>
              <p className="mt-1.5">
                {APP_IDENTITY.name} adalah prototipe penelitian untuk pemantauan
                hidrologi gambut dan belum tervalidasi di lapangan. Pada Tahap 2 ini,
                belum ada backend database atau layanan autentikasi yang aktif.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-[#102019]">
                2. Data pada mode demo
              </h2>
              <p className="mt-1.5">
                Saat menggunakan mode &ldquo;Coba tanpa akun (untuk juri)&rdquo;,
                seluruh angka yang tampil diberi label <strong>SIMULASI</strong>.
                Pilihan peran dan skenario hanya disimpan sementara pada sesi browser
                (<code>sessionStorage</code>) dan dihapus saat keluar demo atau
                menutup tab.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-[#102019]">
                3. Rencana data pada sistem aktif (Tahap 3+)
              </h2>
              <p className="mt-1.5">
                Saat backend Express dan PostgreSQL (Supabase) diaktifkan, data yang
                dikelola meliputi akun pengguna yang disetujui admin, identitas dan
                lokasi titik sensor, pembacaan parameter hidrologi, serta catatan dan
                foto verifikasi lapangan dari petugas. Kunci perangkat ESP32 disimpan
                dalam bentuk hash di sisi server.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-[#102019]">
                4. Batasan keputusan
              </h2>
              <p className="mt-1.5">
                Sistem ini menyediakan pemantauan dan saran berbasis aturan. Keputusan
                lapangan termasuk pembukaan atau penutupan sekat kanal tetap berada di
                tangan petugas dan pihak berwenang.
              </p>
            </section>
          </div>
        </article>
      </main>
    </div>
  );
}
