import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  OctagonAlert,
} from 'lucide-react';
import type { StatusSisaHari } from '../lib/hidrologi';

const GAYA: Record<StatusSisaHari, { warna: string; ikon: typeof Clock }> = {
  Aman: { warna: 'text-[#15704c]', ikon: CheckCircle2 },
  Siaga: { warna: 'text-[#8a5a2b]', ikon: Clock },
  Awas: { warna: 'text-[#b45309]', ikon: AlertTriangle },
  Terlewati: { warna: 'text-[#b91c1c]', ikon: OctagonAlert },
  'Tidak dapat dihitung': { warna: 'text-[#435a52]', ikon: HelpCircle },
};

export function StatusSisaHariBadge({ status }: { status: StatusSisaHari }) {
  const { warna, ikon: Ikon } = GAYA[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${warna}`}
    >
      <Ikon className="h-3.5 w-3.5 shrink-0" />
      {status}
    </span>
  );
}
