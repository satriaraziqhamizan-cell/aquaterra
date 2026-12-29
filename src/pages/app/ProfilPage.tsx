import { APP_IDENTITY, AuthUserProfile, ROLE_LABELS, UserRole } from '../../types';

interface ProfilPageProps {
  mode: 'demo' | 'auth';
  role: UserRole;
  authUser?: AuthUserProfile | null;
}

export default function ProfilPage({ mode, role, authUser }: ProfilPageProps) {
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#102019]">
          Profil Akun
        </h1>
        <p className="mt-1 text-sm text-[#435a52]">
          Ringkasan identitas, peran, dan hak akses Anda di {APP_IDENTITY.name}.
        </p>
      </div>

      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
        <dl className="grid grid-cols-1 gap-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[#647b73]">Mode akses</dt>
            <dd className="mt-1 font-semibold text-[#102019]">
              {mode === 'demo' ? 'Mode Demo Juri (SIMULASI)' : 'Akun terdaftar'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#647b73]">Peran</dt>
            <dd className="mt-1 font-semibold text-[#15704c]">
              {ROLE_LABELS[role]}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#647b73]">Nama / Email</dt>
            <dd className="mt-1 font-medium text-[#102019]">
              {mode === 'demo'
                ? 'Pengguna Demo (tanpa akun)'
                : authUser?.displayName
                  ? `${authUser.displayName} · ${authUser.email}`
                  : authUser?.email ?? '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#647b73]">Status persetujuan</dt>
            <dd className="mt-1 font-medium text-[#102019]">
              {mode === 'demo'
                ? 'Aktif sementara (SIMULASI)'
                : authUser?.status === 'disetujui'
                  ? 'Disetujui admin'
                  : authUser?.status === 'ditolak'
                    ? 'Ditolak'
                    : 'Menunggu persetujuan'}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-[#647b73]">Hak akses peran ini</dt>
            <dd className="mt-1 text-[#435a52]">
              {role === 'admin'
                ? 'Akses penuh: lihat seluruh data, catat verifikasi lapangan, setujui akun, kelola perangkat/kunci ESP32, dan pengaturan sistem.'
                : role === 'petugas'
                  ? 'Lihat seluruh data pemantauan, rekomendasi, riwayat, dan catat verifikasi lapangan.'
                  : 'Hanya melihat ringkasan, peta, sensor, dasar perhitungan, prediksi, rekomendasi, riwayat, dan panduan.'}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
