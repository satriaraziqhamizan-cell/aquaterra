import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  CloudRain,
  Droplets,
  HelpCircle,
  Hourglass,
  Thermometer,
  Waves,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  DemoDeviceReading,
  DemoScenario,
  HidrologiPerangkat,
  SCENARIO_LABELS,
  UserRole,
} from '../../types';
import {
  WATER_TABLE_REFERENCES,
  type WaterTableStatus,
} from '../../lib/waterStatus';
import { StatusSisaHariBadge } from '../../components/StatusSisaHariBadge';
import { teksSisaHari, urutkanPrioritas } from '../../lib/hidrologi';
import {
  getScenarioSummary,
  type DemoAlertItem,
} from '../../data/demoSimulation';

interface RingkasanPageProps {
  mode: 'demo' | 'auth';
  role?: UserRole;
  devices: DemoDeviceReading[];
  hidrologi: HidrologiPerangkat[];
  alerts?: DemoAlertItem[];
  scenario?: DemoScenario;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onNavigateSensor: () => void;
  onNavigateSisaHari: () => void;
  onNavigateBasis: () => void;
  onNavigateSettings?: () => void;
}

function getStatusStyle(status: WaterTableStatus) {
  switch (status) {
    case 'Dalam batas':
      return {
        text: 'text-[#15704c]',
        bg: 'bg-[#eff6f2]',
        border: 'border-[#15704c]/25',
        icon: CheckCircle2,
      };
    case 'Melewati batas':
      return {
        text: 'text-[#b91c1c]',
        bg: 'bg-[#fef2f2]',
        border: 'border-[#b91c1c]/25',
        icon: AlertTriangle,
      };
    default:
      return {
        text: 'text-[#435a52]',
        bg: 'bg-[#f5f8f6]',
        border: 'border-[#c9d5ce]',
        icon: HelpCircle,
      };
  }
}

export default function RingkasanPage({
  mode,
  role = 'tamu',
  devices,
  hidrologi,
  alerts = [],
  scenario = 'normal',
  loading = false,
  error = null,
  onRetry,
  onNavigateSensor,
  onNavigateSisaHari,
  onNavigateBasis,
  onNavigateSettings,
}: RingkasanPageProps) {
  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-[#e4ebe7]" />
        <div className="h-32 w-full animate-pulse rounded-2xl border border-[#e4ebe7] bg-white" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-[#e4ebe7] bg-white"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <section
        role="alert"
        className="rounded-2xl border border-[#b91c1c]/25 bg-[#fef2f2] p-6 text-center"
      >
        <AlertTriangle className="mx-auto h-7 w-7 text-[#b91c1c]" />
        <h1 className="mt-3 text-lg font-bold text-[#102019]">
          Gagal memuat ringkasan
        </h1>
        <p className="mt-1 text-sm text-[#991b1b]">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#15704c] px-5 text-sm font-semibold text-white hover:bg-[#0e4a33]"
          >
            Muat ulang
          </button>
        )}
      </section>
    );
  }

  if (devices.length === 0) {
    return (
      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-[#102019]">
          Belum ada perangkat terdaftar
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#435a52]">
          Database PostgreSQL aktif, tetapi belum ada unit ESP32 yang ditambahkan.
          {role === 'admin'
            ? ' Silakan daftarkan perangkat melalui menu Pengaturan.'
            : ' Hubungi admin untuk menambahkan unit pemantauan.'}
        </p>
        {role === 'admin' && onNavigateSettings && (
          <button
            type="button"
            onClick={onNavigateSettings}
            className="mt-4 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#15704c] px-5 text-sm font-semibold text-white hover:bg-[#0e4a33]"
          >
            Buka Pengaturan
          </button>
        )}
      </section>
    );
  }

  const primary = devices[0];
  const onlineCount = devices.filter((d) => d.online).length;
  const offlineCount = devices.length - onlineCount;
  const statusStyle = getStatusStyle(primary.waterTableStatus);
  const StatusIcon = statusStyle.icon;
  const prioritas = urutkanPrioritas(hidrologi);
  const perId = new Map(hidrologi.map((h) => [h.device.deviceId, h.hidrologi]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#102019]">
            Ringkasan Pemantauan
          </h1>
          <p className="mt-1 text-sm text-[#435a52]">
            {mode === 'demo' ? (
              <>
                Skenario aktif: <strong>{SCENARIO_LABELS[scenario]}</strong> (data{' '}
                <strong>SIMULASI</strong>) — {getScenarioSummary(scenario)}
              </>
            ) : (
              <>
                Data perangkat terbaru dari database PostgreSQL
                {primary.simulated ? ' (bertanda SIMULASI).' : '.'}
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-[#435a52] tabular-nums shrink-0">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#15704c]">
            <Wifi className="h-4 w-4" />
            {onlineCount} online
          </span>
          {offlineCount > 0 && (
            <span className="inline-flex items-center gap-1.5 font-medium text-[#b91c1c]">
              <WifiOff className="h-4 w-4" />
              {offlineCount} offline
            </span>
          )}
        </div>
      </div>

      {/* Primary Water Table Status Snapshot */}
      <section
        className={`rounded-2xl border p-6 ${statusStyle.border} ${statusStyle.bg}`}
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#435a52]">
              Status kedalaman muka air ({WATER_TABLE_REFERENCES.regulationTitle}) ·{' '}
              {primary.deviceId}
              {primary.simulated ? ' · SIMULASI' : ''}
            </p>
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="font-mono text-3xl font-bold tracking-tight text-[#102019] tabular-nums">
                {primary.waterTableDepth === null
                  ? '—'
                  : `${primary.waterTableDepth.toFixed(1)} cm`}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 text-sm font-semibold ${statusStyle.text}`}
              >
                <StatusIcon className="h-4 w-4" />
                {primary.waterTableStatus}
              </span>
            </div>
            <p className="text-xs text-[#435a52]">
              Batas acuan &le; {WATER_TABLE_REFERENCES.limitCm} cm (0,4 m) di bawah
              permukaan gambut. {WATER_TABLE_REFERENCES.limitationNote}
            </p>
            <p className="pt-1 text-xs text-[#435a52]">
              <span className="font-medium text-[#102019]">
                Tren muka air (info, tanpa peringatan):
              </span>{' '}
              <span className="font-mono tabular-nums">
                {primary.waterTrendLabel}
              </span>
              {primary.waterTrendCmPerDay !== null
                ? ` · rentang ${primary.waterTrendSpanDays.toFixed(1)} hari`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateBasis}
            className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#c9d5ce] bg-white px-5 text-sm font-semibold text-[#102019] hover:border-[#15704c] whitespace-nowrap shrink-0"
          >
            Lihat dasar perhitungan
          </button>
        </div>
      </section>

      {/* Sisa Hari Aman: titik mana yang didahulukan */}
      <section className="rounded-2xl border border-[#e4ebe7] bg-white shadow-xs">
        <div className="flex flex-col justify-between gap-2 border-b border-[#e4ebe7] px-6 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Hourglass className="h-4 w-4 shrink-0 text-[#15704c]" />
            <div>
              <h2 className="text-base font-semibold text-[#102019]">
                Titik yang didahulukan{mode === 'demo' ? ' (SIMULASI)' : ''}
              </h2>
              <p className="text-xs text-[#647b73]">
                Diurutkan dari Sisa Hari Aman terpendek, dengan anggapan tidak
                turun hujan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onNavigateSisaHari}
            className="min-h-[44px] self-start text-xs font-semibold text-[#15704c] hover:text-[#0e4a33] hover:underline sm:self-auto"
          >
            Buka sisa hari &amp; kebutuhan air
          </button>
        </div>
        <ol className="grid grid-cols-1 divide-y divide-[#eff4f1] lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          {prioritas.slice(0, 3).map(({ device, hidrologi: h }, i) => (
            <li key={device.deviceId} className="px-6 py-4">
              <p className="text-xs text-[#647b73]">
                {i + 1}. {device.deviceId} · {device.name}
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-mono text-2xl font-semibold text-[#102019] tabular-nums">
                  {teksSisaHari(h.ramal)}
                </span>
                <StatusSisaHariBadge status={h.ramal.status} />
              </div>
              <p className="mt-1 text-xs text-[#435a52]">
                {h.ramal.lajuSurut === null
                  ? h.ramal.keterangan
                  : h.ramal.lajuSurut > 0
                    ? `Surut ${h.ramal.lajuSurut.toFixed(2)} cm/hari`
                    : 'Muka air sedang naik'}
                {h.takar && h.takar.m3PerHa > 0
                  ? ` · perlu ${Math.round(h.takar.m3PerHa)} m³ air/ha`
                  : ''}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* 4 Parameter Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#15704c]">
            <span className="text-xs font-medium text-[#647b73]">
              Kelembapan tanah (indeks relatif)
            </span>
            <Droplets className="h-4 w-4" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#102019] tabular-nums">
            {primary.soilMoisture === null
              ? 'Kosong (null)'
              : `${primary.soilMoisture.toFixed(1)}%`}
          </div>
          <p className="mt-1 text-xs text-[#647b73]">
            ADC mentah:{' '}
            <span className="font-mono tabular-nums">
              {primary.soilMoistureAdc === null ? '—' : primary.soilMoistureAdc}
            </span>
            {' · '}belum dikalibrasi untuk gambut
            {primary.simulated ? ' · SIMULASI' : ''}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#15704c]">
            <span className="text-xs font-medium text-[#647b73]">
              Kedalaman muka air
            </span>
            <Waves className="h-4 w-4" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#102019] tabular-nums">
            {primary.waterTableDepth === null
              ? 'Kosong (null)'
              : `${primary.waterTableDepth.toFixed(1)} cm`}
          </div>
          <p className="mt-1 text-xs text-[#8a5a2b]">
            Acuan 40 cm (PP 57/2016)
            {primary.simulated ? ' · SIMULASI' : ''}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#647b73]">
            <span className="text-xs font-medium text-[#647b73]">Suhu tanah</span>
            <Thermometer className="h-4 w-4" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#102019] tabular-nums">
            {primary.soilTemperature === null
              ? 'Kosong (null)'
              : `${primary.soilTemperature.toFixed(1)} °C`}
          </div>
          <p className="mt-1 text-xs text-[#647b73]">
            Data pengukuran saja{primary.simulated ? ' · SIMULASI' : ''}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#15704c]">
            <span className="text-xs font-medium text-[#647b73]">
              {primary.rainfall7dDays === 7
                ? 'Total hujan 7 hari'
                : 'Total hujan (belum 7 hari)'}
            </span>
            <CloudRain className="h-4 w-4" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#102019] tabular-nums">
            {primary.rainfall7d === null
              ? 'Tidak dapat dihitung'
              : `${primary.rainfall7d.toFixed(1)} mm`}
          </div>
          <p className="mt-1 text-xs text-[#647b73]">
            {primary.rainfall7dLabel}
            {primary.simulated ? ' · SIMULASI' : ''}
          </p>
        </div>
      </section>

      {/* Device list table */}
      <section className="overflow-hidden rounded-2xl border border-[#e4ebe7] bg-white shadow-xs">
        <div className="flex flex-col justify-between gap-2 border-b border-[#e4ebe7] px-6 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-[#102019]">
              Titik Perangkat Muaro Jambi
              {mode === 'demo' ? ' (SIMULASI)' : ''}
            </h2>
            <p className="text-xs text-[#647b73]">
              Status offline otomatis aktif jika perangkat tidak mengirim selama 3×
              interval pengiriman.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateSensor}
            className="min-h-[44px] self-start text-xs font-semibold text-[#15704c] hover:text-[#0e4a33] hover:underline sm:self-auto"
          >
            Buka modul sensor
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e4ebe7] bg-[#f5f8f6] text-xs font-medium text-[#435a52]">
                <th className="px-6 py-3">Perangkat</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Muka Air</th>
                <th className="px-4 py-3 text-right">Lembap (Relatif / ADC)</th>
                <th className="px-4 py-3 text-right">Suhu (data)</th>
                <th className="px-4 py-3 text-right">Sisa Hari Aman</th>
                <th className="px-6 py-3">Status Muka Air</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eff4f1]">
              {devices.map((d) => {
                const st = getStatusStyle(d.waterTableStatus);
                const StIcon = st.icon;
                return (
                  <tr key={d.deviceId} className="hover:bg-[#f5f8f6]">
                    <td className="px-6 py-3.5">
                      <div className="font-semibold text-[#102019]">
                        {d.deviceId} — {d.name}
                        {d.simulated && (
                          <span className="ml-2 text-[11px] font-semibold text-[#8a5a2b]">
                            [SIMULASI]
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#647b73]">
                        {d.village} · {d.lastSeenText}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {d.online ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15704c]">
                          <Wifi className="h-3.5 w-3.5" />
                          Online
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#b91c1c]">
                          <WifiOff className="h-3.5 w-3.5" />
                          Offline
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-[#102019] tabular-nums">
                      {d.waterTableDepth === null
                        ? 'null'
                        : `${d.waterTableDepth.toFixed(1)} cm`}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-[#102019] tabular-nums">
                      {d.soilMoisture === null
                        ? 'null'
                        : `${d.soilMoisture.toFixed(1)}%`}
                      <div className="text-[11px] text-[#647b73]">
                        ADC: {d.soilMoistureAdc === null ? '—' : d.soilMoistureAdc}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-[#102019] tabular-nums">
                      {d.soilTemperature === null
                        ? 'null'
                        : `${d.soilTemperature.toFixed(1)} °C`}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-[#102019] tabular-nums">
                      {perId.has(d.deviceId)
                        ? teksSisaHari(perId.get(d.deviceId)!.ramal)
                        : '—'}
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${st.text}`}
                      >
                        <StIcon className="h-3.5 w-3.5" />
                        {d.waterTableStatus}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Peringatan Lingkungan & Teknis (dipisahkan) */}
      {(() => {
        const envAlerts = alerts.filter((a) => a.category === 'lingkungan');
        const techAlerts = alerts.filter((a) => a.category === 'teknis');

        const renderList = (items: DemoAlertItem[], emptyText: string) =>
          items.length === 0 ? (
            <div className="px-6 py-6 text-center text-sm text-[#435a52]">
              {emptyText}
            </div>
          ) : (
            <ul className="divide-y divide-[#eff4f1]">
              {items.slice(0, 8).map((a) => {
                const resolved = a.acknowledged;
                return (
                  <li
                    key={a.id}
                    className="flex flex-col gap-1 px-6 py-4 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="flex items-start gap-3">
                      {resolved ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15704c]" />
                      ) : (
                        <AlertTriangle
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            a.category === 'lingkungan'
                              ? 'text-[#b91c1c]'
                              : 'text-[#8a5a2b]'
                          }`}
                        />
                      )}
                      <div>
                        <p className="text-sm font-semibold text-[#102019]">
                          {a.title}
                          {a.isSimulated && (
                            <span className="ml-2 text-[11px] font-semibold text-[#8a5a2b]">
                              [SIMULASI]
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-xs text-[#435a52]">{a.message}</p>
                        <p
                          className={`mt-1 text-[11px] font-semibold ${
                            resolved ? 'text-[#15704c]' : 'text-[#b91c1c]'
                          }`}
                        >
                          {resolved ? 'Selesai' : 'Aktif'}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 pl-7 text-xs text-[#647b73] tabular-nums sm:pl-4 sm:text-right">
                      <div>{a.deviceId}</div>
                      <div>
                        {new Date(a.createdAt).toLocaleString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          );

        return (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="overflow-hidden rounded-2xl border border-[#e4ebe7] bg-white shadow-xs">
              <div className="flex items-center justify-between gap-2 border-b border-[#e4ebe7] px-6 py-4">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-[#b91c1c]" />
                  <div>
                    <h2 className="text-base font-semibold text-[#102019]">
                      Peringatan Lingkungan{mode === 'demo' ? ' (SIMULASI)' : ''}
                    </h2>
                    <p className="text-xs text-[#647b73]">
                      Hanya dari batas 40 cm (PP No. 57 Tahun 2016)
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs text-[#647b73] tabular-nums">
                  {envAlerts.filter((a) => !a.acknowledged).length} aktif
                </span>
              </div>
              {renderList(envAlerts, 'Tidak ada peringatan lingkungan saat ini.')}
            </section>

            <section className="overflow-hidden rounded-2xl border border-[#e4ebe7] bg-white shadow-xs">
              <div className="flex items-center justify-between gap-2 border-b border-[#e4ebe7] px-6 py-4">
                <div className="flex items-center gap-2">
                  <WifiOff className="h-4 w-4 text-[#8a5a2b]" />
                  <div>
                    <h2 className="text-base font-semibold text-[#102019]">
                      Peringatan Teknis{mode === 'demo' ? ' (SIMULASI)' : ''}
                    </h2>
                    <p className="text-xs text-[#647b73]">
                      Sensor rusak (null) dan perangkat offline
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs text-[#647b73] tabular-nums">
                  {techAlerts.filter((a) => !a.acknowledged).length} aktif
                </span>
              </div>
              {renderList(techAlerts, 'Tidak ada peringatan teknis saat ini.')}
            </section>
          </div>
        );
      })()}
    </div>
  );
}
