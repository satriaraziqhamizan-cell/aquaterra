import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastMessage } from '../types';

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const Icon =
    toast.tone === 'success'
      ? CheckCircle2
      : toast.tone === 'warning'
        ? AlertTriangle
        : Info;

  const iconColor =
    toast.tone === 'success'
      ? 'text-[#15704c]'
      : toast.tone === 'warning'
        ? 'text-[#8a5a2b]'
        : 'text-[#435a52]';

  return (
    <div
      className="fixed bottom-20 left-1/2 z-[110] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-xl border border-[#e4ebe7] bg-white px-4 py-3 shadow-lg lg:bottom-6"
      role="status"
      aria-live="polite"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <Icon className={`h-5 w-5 shrink-0 ${iconColor}`} />
        <p className="text-sm font-medium text-[#102019]">{toast.text}</p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#647b73] hover:bg-[#f5f8f6] hover:text-[#102019]"
        aria-label="Tutup notifikasi"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
