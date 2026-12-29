import { AlertTriangle, CheckCircle2, Info, Wrench } from 'lucide-react';
import { DemoDeviceReading } from '../../types';
import { WATER_TABLE_REFERENCES } from '../../lib/waterStatus';

interface RekomendasiPageProps {
  mode: 'demo' | 'auth';
  devices: DemoDeviceReading[];
}

interface RuleAdvice {
  kind: 'teknis' | 'lingkungan' | 'rutin';
  title: string;
  detail: string;
  reason: string;
}

function buildAdviceForDevice(d: DemoDeviceReading): RuleAdvice[] {
  const list: RuleAdvice[] = [];

  if (!d.online) {
    list.push({
      kind: 'teknis',
      title: 'Periksa perangkat dan jaringan di lokasi',
      detail:
        'Pastikan catu daya, panel surya/baterai, dan koneksi WiFi ESP32 masih berfungsi.',
      reason: `Status perangkat offline (${d.lastSeenText}).`,
    });
  }

  const missing: string[] = [];
  if (d.waterTableDepth === null) missing.push('muka air');
  if (d.soilMoisture === null) missing.push('kelembapan tanah');
  if (d.soilTemperature === null) missing.push('suhu tanah');
  if (d.rainfall === null) missing.push('curah hujan');

  if (missing.length > 0) {
    list.push({
      kind: 'teknis',
      title: 'Cek kabel dan kalibrasi sensor yang bernilai kosong (null)',
      detail:
        'Lakukan pemeriksaan fisik di lapangan; jangan mengganti nilai rusak dengan angka nol.',
      reason: `Parameter mengirim null: ${missing.join(', ')}.`,
    });
  }

  if (d.waterTableStatus === 'Melewati batas' && d.waterTableDepth !== null) {
    list.push({
      kind: 'lingkungan',
      title: 'Lakukan verifikasi lapangan dan periksa kondisi kanal sekitar',
      detail:
        'Catat tinggi muka air aktual dengan mistar ukur, kondisi permukaan gambut, serta koordinasikan temuan ke pihak pengelola. Sistem tidak memutuskan pembukaan atau penutupan sekat kanal.',
      reason: `Kedalaman muka air ${d.waterTableDepth.toFixed(1)} cm melewati batas ${WATER_TABLE_REFERENCES.limitCm} cm (${WATER_TABLE_REFERENCES.regulationTitle}).`,
    });
  }

  if (list.length === 0) {
    list.push({
      kind: 'rutin',
      title: 'Lanjutkan pemantauan rutin',
      detail: `Perangkat aktif, seluruh sensor terbaca, dan kedalaman muka air berada dalam batas. Catatan: ${WATER_TABLE_REFERENCES.limitationNote}`,
      reason: `Status muka air: ${d.waterTableStatus}.`,
    });
  }

  return list;
}

export default function RekomendasiPage({
  mode,
  devices,
}: RekomendasiPageProps) {
  if (devices.length === 0) {
    return (
      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-[#102019]">
          Rekomendasi Pemeriksaan
        </h1>
        <p className="mt-2 text-sm text-[#435a52]">
          Belum ada data perangkat untuk menghasilkan saran pemeriksaan.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#102019]">
          Rekomendasi Pemeriksaan {mode === 'demo' ? '(SIMULASI)' : ''}
        </h1>
        <p className="mt-1 text-sm text-[#435a52]">
          Saran hanya mengikuti status muka air ({WATER_TABLE_REFERENCES.regulationTitle}:{' '}
          {WATER_TABLE_REFERENCES.limitCm} cm), sensor rusak (null), atau perangkat
          offline.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-[#8a5a2b]/25 bg-[#faf6f1] px-4 py-3.5 text-xs leading-relaxed text-[#5c3d1e]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#8a5a2b]" />
        <span>
          <strong>Batas keputusan sistem:</strong> GAMBUT-SENTINEL hanya memberi
          saran verifikasi lapangan, pemeriksaan kanal, dan peningkatan frekuensi
          pantau. Sistem ini <strong>tidak</strong> memutuskan pembukaan atau
          penutupan sekat kanal secara otomatis.
        </span>
      </div>

      <div className="space-y-5">
        {devices.map((d) => {
          const adviceList = buildAdviceForDevice(d);
          return (
            <section
              key={d.deviceId}
              className="overflow-hidden rounded-2xl border border-[#e4ebe7] bg-white shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4ebe7] bg-[#f5f8f6] px-6 py-3.5">
                <div>
                  <h2 className="text-sm font-semibold text-[#102019]">
                    {d.deviceId} — {d.name}
                    {d.simulated ? ' [SIMULASI]' : ''}
                  </h2>
                  <p className="text-xs text-[#647b73]">
                    {d.village} · Status muka air: {d.waterTableStatus}
                  </p>
                </div>
              </div>
              <ul className="divide-y divide-[#eff4f1]">
                {adviceList.map((adv, idx) => {
                  const Icon =
                    adv.kind === 'lingkungan'
                      ? AlertTriangle
                      : adv.kind === 'teknis'
                        ? Wrench
                        : CheckCircle2;
                  const tone =
                    adv.kind === 'lingkungan'
                      ? 'text-[#b91c1c]'
                      : adv.kind === 'teknis'
                        ? 'text-[#8a5a2b]'
                        : 'text-[#15704c]';
                  const kindLabel =
                    adv.kind === 'lingkungan'
                      ? 'Batas 40 cm'
                      : adv.kind === 'teknis'
                        ? 'Teknis'
                        : 'Pemantauan rutin';
                  return (
                    <li key={idx} className="px-6 py-4">
                      <div className="flex items-start gap-3">
                        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${tone}`} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="text-sm font-semibold text-[#102019]">
                              {adv.title}
                            </span>
                            <span className={`text-xs font-medium ${tone}`}>
                              {kindLabel}
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-[#435a52]">
                            {adv.detail}
                          </p>
                          <p className="mt-1 text-xs text-[#647b73]">
                            Dasar aturan: {adv.reason}
                          </p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
