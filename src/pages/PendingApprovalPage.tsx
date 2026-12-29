import { ArrowLeft, Clock, LogOut, RefreshCw } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { APP_IDENTITY } from '../types';

interface PendingApprovalPageProps {
  email?: string;
  status?: 'menunggu' | 'ditolak';
  onCheckAgain?: () => void;
  onSignOut?: () => void;
  onBackHome: () => void;
  onOpenDemo: () => void;
}

export function PendingApprovalPage({
  email,
  status = 'menunggu',
  onCheckAgain,
  onSignOut,
  onBackHome,
  onOpenDemo,
}: PendingApprovalPageProps) {
  const isRejected = status === 'ditolak';

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f5f8f6] px-4 py-10 text-[#102019]">
      <div className="w-full max-w-md rounded-2xl border border-[#e4ebe7] bg-white p-6 text-center shadow-sm sm:p-8">
        <div className="mx-auto flex justify-center">
          <BrandLogo size="md" />
        </div>

        <div
          className={`mx-auto mt-5 flex h-12 w-12 items-center justify-center rounded-full ${
            isRejected
              ? 'bg-[#fef2f2] text-[#b91c1c]'
              : 'bg-[#faf6f1] text-[#8a5a2b]'
          }`}
        >
          <Clock className="h-6 w-6" />
        </div>

        <p
          className={`mt-4 text-xs font-semibold ${
            isRejected ? 'text-[#b91c1c]' : 'text-[#8a5a2b]'
          }`}
        >
          Status akun:{' '}
          {isRejected ? 'Ditolak oleh admin' : 'Menunggu persetujuan admin'}
        </p>
        <h1 className="mt-1.5 text-xl font-bold text-[#102019]">
          {isRejected ? 'Akses akun tidak disetujui' : 'Akun Anda sedang ditinjau'}
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[#435a52]">
          {email ? (
            <>
              Akun <strong className="text-[#102019]">{email}</strong>{' '}
            </>
          ) : (
            'Akun Anda '
          )}
          {isRejected
            ? 'belum diizinkan mengakses data operasional. Hubungi admin pengelola jika ini keliru.'
            : `telah terverifikasi dan sedang menunggu persetujuan admin sebelum dapat membuka dasbor ${APP_IDENTITY.name}.`}
        </p>

        <div className="mt-6 space-y-2.5">
          {!isRejected && onCheckAgain && (
            <button
              type="button"
              onClick={onCheckAgain}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#15704c] px-4 text-sm font-semibold text-white hover:bg-[#0e4a33]"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Periksa status persetujuan</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenDemo}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[#c9d5ce] bg-white px-4 text-sm font-semibold text-[#102019] hover:bg-[#f5f8f6]"
          >
            Coba mode demo juri (SIMULASI)
          </button>
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#e4ebe7] bg-white px-4 text-sm font-medium text-[#435a52] hover:bg-[#f5f8f6]"
            >
              <LogOut className="h-4 w-4" />
              <span>Keluar akun</span>
            </button>
          )}
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 text-xs font-medium text-[#647b73] hover:text-[#102019]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke beranda</span>
          </button>
        </div>
      </div>
    </div>
  );
}
