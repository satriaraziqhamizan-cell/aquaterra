import { Eye, ShieldCheck, Wrench, X } from 'lucide-react';
import { ROLE_LABELS, UserRole } from '../types';

interface DemoRoleModalProps {
  onClose: () => void;
  onSelectRole: (role: UserRole) => void;
}

const ROLE_OPTIONS: Array<{
  role: UserRole;
  description: string;
  icon: typeof ShieldCheck;
}> = [
  {
    role: 'admin',
    description:
      'Melihat seluruh menu termasuk Pengaturan (persetujuan akun, perangkat, kunci, dan pengaturan sistem).',
    icon: ShieldCheck,
  },
  {
    role: 'petugas',
    description:
      'Melihat pemantauan, rekomendasi, riwayat, dan akses ke kerangka pencatatan Verifikasi Lapangan.',
    icon: Wrench,
  },
  {
    role: 'tamu',
    description:
      'Akses baca saja untuk memantau ringkasan, peta, grafik sensor, dasar perhitungan, dan panduan.',
    icon: Eye,
  },
];

export function DemoRoleModal({ onClose, onSelectRole }: DemoRoleModalProps) {
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#102019]/40 p-4">
      <div
        className="w-full max-w-lg rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-lg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-role-title"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#e4ebe7] pb-4">
          <div>
            <p className="text-xs font-semibold text-[#8a5a2b]">
              Mode Demo Juri · Data SIMULASI
            </p>
            <h2
              id="demo-role-title"
              className="mt-1 text-lg font-bold text-[#102019]"
            >
              Pilih peran untuk mencoba aplikasi
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#647b73]">
              Seluruh data di mode ini berlabel SIMULASI, tidak menyentuh database
              asli, dan bisa direset kapan saja.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-[#647b73] hover:bg-[#f5f8f6] hover:text-[#102019]"
            aria-label="Tutup pilihan peran"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {ROLE_OPTIONS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.role}
                type="button"
                onClick={() => onSelectRole(item.role)}
                className="flex min-h-[64px] w-full items-start gap-4 rounded-xl border border-[#e4ebe7] bg-white p-4 text-left transition-colors hover:border-[#15704c] hover:bg-[#f5f8f6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15704c]/40"
              >
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#eff4f1] text-[#15704c]">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#102019]">
                    Masuk sebagai {ROLE_LABELS[item.role]}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#647b73]">
                    {item.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
