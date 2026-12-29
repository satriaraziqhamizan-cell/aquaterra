import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  Compass,
  FileText,
  GitCompareArrows,
  Hourglass,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  RefreshCw,
  RotateCcw,
  Scale,
  Settings,
  TrendingUp,
  User,
  Waves,
  WifiOff,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import {
  getDemoAlerts,
  getDemoDevices,
  getDemoHarian,
  type DemoAlertItem,
} from '../data/demoSimulation';
import { authFetch } from '../lib/firebase';
import { hitungHidrologi, type DataHarian } from '../lib/hidrologi';
import {
  APP_IDENTITY,
  AppSection,
  AuthUserProfile,
  DemoDeviceReading,
  DemoScenario,
  DemoSession,
  HidrologiPerangkat,
  ROLE_LABELS,
  SCENARIO_LABELS,
  UserRole,
} from '../types';

const RingkasanPage = lazy(() => import('./app/RingkasanPage'));
const SisaHariPage = lazy(() => import('./app/SisaHariPage'));
const UjiSekatPage = lazy(() => import('./app/UjiSekatPage'));
const PetaPage = lazy(() => import('./app/PetaPage'));
const SensorPage = lazy(() => import('./app/SensorPage'));
const DasarPerhitunganPage = lazy(() => import('./app/DasarPerhitunganPage'));
const PrediksiPage = lazy(() => import('./app/PrediksiPage'));
const RekomendasiPage = lazy(() => import('./app/RekomendasiPage'));
const VerifikasiPage = lazy(() => import('./app/VerifikasiPage'));
const RiwayatPage = lazy(() => import('./app/RiwayatPage'));
const PanduanPage = lazy(() => import('./app/PanduanPage'));
const ProfilPage = lazy(() => import('./app/ProfilPage'));
const PengaturanPage = lazy(() => import('./app/PengaturanPage'));

interface DashboardShellProps {
  mode: 'demo' | 'auth';
  role: UserRole;
  authUser?: AuthUserProfile | null;
  demoSession?: DemoSession | null;
  section: AppSection;
  onNavigateSection: (section: AppSection) => void;
  onChangeScenario?: (scenario: DemoScenario) => void;
  onOpenRoleModal?: () => void;
  onResetDemo?: () => void;
  onExit: () => void;
}

interface ApiAlertItem {
  id: number;
  deviceId: string;
  level: string;
  category?: 'lingkungan' | 'teknis';
  title: string;
  message: string;
  acknowledged: boolean;
  createdAt: string;
}

interface ApiLatestDevice {
  deviceId: string;
  name: string;
  village: string;
  latitude: number;
  longitude: number;
  online: boolean;
  lastSeenAt: string | null;
  rainfall7d: number | null;
  rainfall7dDays: number;
  rainfall7dLabel: string;
  waterTrendCmPerDay: number | null;
  waterTrendSpanDays: number;
  waterTrendLabel: string;
  latestReading: {
    soilMoisture: number | null;
    soilMoistureAdc?: number | null;
    waterTableDepth: number | null;
    soilTemperature: number | null;
    rainfall: number | null;
    recordedAt: string;
    isSimulated: boolean;
  } | null;
  waterTableStatus: DemoDeviceReading['waterTableStatus'];
}

const NAV_ITEMS: Array<{
  id: AppSection;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  adminOnly?: boolean;
}> = [
  { id: 'ringkasan', label: 'Ringkasan', shortLabel: 'Ringkas', icon: LayoutDashboard },
  { id: 'sisa-hari', label: 'Sisa Hari & Air', shortLabel: 'Sisa Hari', icon: Hourglass },
  { id: 'uji-sekat', label: 'Uji Sekat', shortLabel: 'Uji', icon: GitCompareArrows },
  { id: 'peta', label: 'Peta', shortLabel: 'Peta', icon: Map },
  { id: 'sensor', label: 'Sensor', shortLabel: 'Sensor', icon: Waves },
  { id: 'dasar-perhitungan', label: 'Dasar Perhitungan', shortLabel: 'Dasar', icon: Scale },
  { id: 'prediksi', label: 'Prediksi', shortLabel: 'Prediksi', icon: TrendingUp },
  { id: 'rekomendasi', label: 'Rekomendasi', shortLabel: 'Saran', icon: Compass },
  { id: 'verifikasi', label: 'Verifikasi', shortLabel: 'Lapangan', icon: ClipboardCheck },
  { id: 'riwayat', label: 'Riwayat & Laporan', shortLabel: 'Riwayat', icon: FileText },
  { id: 'panduan', label: 'Panduan', shortLabel: 'Panduan', icon: BookOpen },
  { id: 'profil', label: 'Profil', shortLabel: 'Profil', icon: User },
  { id: 'pengaturan', label: 'Pengaturan', shortLabel: 'Atur', icon: Settings, adminOnly: true },
];

const MOBILE_PRIMARY_IDS: AppSection[] = ['ringkasan', 'sisa-hari', 'peta', 'sensor'];
const SCENARIOS: DemoScenario[] = ['normal', 'awal_kemarau', 'pengeringan', 'pembasahan', 'sensor_rusak'];

function mapApiDevice(item: ApiLatestDevice): DemoDeviceReading {
  const lastSeenText = item.lastSeenAt
    ? `Terakhir: ${new Date(item.lastSeenAt).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })}`
    : 'Belum pernah mengirim data';

  return {
    deviceId: item.deviceId,
    name: item.name,
    village: item.village,
    lat: item.latitude,
    lng: item.longitude,
    online: item.online,
    lastSeenText,
    soilMoisture: item.latestReading?.soilMoisture ?? null,
    soilMoistureAdc: item.latestReading?.soilMoistureAdc ?? null,
    waterTableDepth: item.latestReading?.waterTableDepth ?? null,
    soilTemperature: item.latestReading?.soilTemperature ?? null,
    rainfall: item.latestReading?.rainfall ?? null,
    rainfall7d: item.rainfall7d,
    rainfall7dDays: item.rainfall7dDays ?? 0,
    rainfall7dLabel: item.rainfall7dLabel ?? 'data 0 dari 7 hari',
    waterTrendCmPerDay: item.waterTrendCmPerDay,
    waterTrendSpanDays: item.waterTrendSpanDays ?? 0,
    waterTrendLabel: item.waterTrendLabel ?? 'Data belum cukup (riwayat < 7 hari)',
    waterTableStatus: item.waterTableStatus,
    simulated: item.latestReading?.isSimulated ?? false,
  };
}

function ModuleLoadingFallback() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Memuat halaman">
      <div className="h-8 w-52 animate-pulse rounded-lg bg-[#e4ebe7]" />
      <div className="h-32 w-full animate-pulse rounded-2xl border border-[#e4ebe7] bg-white" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="h-28 animate-pulse rounded-2xl border border-[#e4ebe7] bg-white"
          />
        ))}
      </div>
    </div>
  );
}

export function DashboardShell({
  mode,
  role,
  authUser,
  demoSession,
  section,
  onNavigateSection,
  onChangeScenario,
  onOpenRoleModal,
  onResetDemo,
  onExit,
}: DashboardShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const [apiDevices, setApiDevices] = useState<DemoDeviceReading[]>([]);
  const [apiAlerts, setApiAlerts] = useState<DemoAlertItem[]>([]);
  const [apiHarian, setApiHarian] = useState<Record<string, DataHarian[]>>({});
  const [apiLoading, setApiLoading] = useState(mode === 'auth');
  const [apiError, setApiError] = useState<string | null>(null);

  const fetchLiveDevices = useCallback(async () => {
    if (mode !== 'auth') return;
    setApiLoading(true);
    setApiError(null);
    try {
      const [devRes, alertRes, harianRes] = await Promise.all([
        authFetch('/api/devices/latest'),
        authFetch('/api/alerts'),
        authFetch('/api/hydrology/daily'),
      ]);
      const devData = await devRes.json();
      if (!devRes.ok) {
        throw new Error(devData.error ?? 'Gagal memuat data perangkat.');
      }
      setApiDevices((devData.devices as ApiLatestDevice[]).map(mapApiDevice));

      if (alertRes.ok) {
        const alertData = await alertRes.json();
        const rows = (alertData.alerts as ApiAlertItem[]) ?? [];
        setApiAlerts(
          rows.map((a) => ({
            id: a.id,
            deviceId: a.deviceId,
            level: a.level,
            category:
              a.category ?? (a.level === 'melewati_batas' ? 'lingkungan' : 'teknis'),
            title: a.title,
            message: a.message,
            acknowledged: a.acknowledged,
            createdAt: a.createdAt,
            isSimulated: false,
          }))
        );
      } else {
        setApiAlerts([]);
      }

      const kelompok: Record<string, DataHarian[]> = {};
      if (harianRes.ok) {
        const { daily } = (await harianRes.json()) as {
          daily: Array<DataHarian & { deviceId: string }>;
        };
        for (const { deviceId, ...hari } of daily) {
          (kelompok[deviceId] ??= []).push(hari);
        }
      }
      setApiHarian(kelompok);
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : 'Gagal terhubung ke server.'
      );
    } finally {
      setApiLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    if (mode === 'auth') {
      void fetchLiveDevices();
    }
  }, [mode, fetchLiveDevices]);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const scenario = demoSession?.scenario ?? 'normal';
  const devices = useMemo(
    () => (mode === 'demo' ? getDemoDevices(scenario) : apiDevices),
    [mode, scenario, apiDevices]
  );
  const alerts =
    mode === 'demo' && demoSession
      ? getDemoAlerts(demoSession.scenario)
      : apiAlerts;

  // Satu sumber hitungan Ramal & Takar untuk Ringkasan, Sisa Hari, dan Rekomendasi
  const hidrologi = useMemo<HidrologiPerangkat[]>(
    () =>
      devices.map((device) => {
        const harian =
          mode === 'demo'
            ? getDemoHarian(device.deviceId, scenario)
            : (apiHarian[device.deviceId] ?? []);
        return {
          device,
          harian,
          hidrologi: hitungHidrologi(harian, device.waterTableDepth),
        };
      }),
    [mode, scenario, apiHarian, devices]
  );

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.adminOnly || role === 'admin'
  );

  const selectSection = (next: AppSection) => {
    onNavigateSection(next);
    setDrawerOpen(false);
  };

  const renderSection = () => {
    switch (section) {
      case 'ringkasan':
        return (
          <RingkasanPage
            mode={mode}
            role={role}
            devices={devices}
            hidrologi={hidrologi}
            alerts={alerts}
            scenario={demoSession?.scenario}
            loading={mode === 'auth' && apiLoading}
            error={mode === 'auth' ? apiError : null}
            onRetry={mode === 'auth' ? () => void fetchLiveDevices() : undefined}
            onNavigateSensor={() => selectSection('sensor')}
            onNavigateSisaHari={() => selectSection('sisa-hari')}
            onNavigateBasis={() => selectSection('dasar-perhitungan')}
            onNavigateSettings={() => selectSection('pengaturan')}
          />
        );
      case 'sisa-hari':
        return (
          <SisaHariPage
            mode={mode}
            items={hidrologi}
            loading={mode === 'auth' && apiLoading}
          />
        );
      case 'uji-sekat':
        return (
          <UjiSekatPage
            key={`${mode}-${scenario}`}
            mode={mode}
            items={hidrologi}
            scenario={scenario}
            onOpenContoh={
              onChangeScenario ? () => onChangeScenario('awal_kemarau') : undefined
            }
          />
        );
      case 'peta':
        return (
          <PetaPage
            mode={mode}
            devices={devices}
            loading={mode === 'auth' && apiLoading}
            error={mode === 'auth' ? apiError : null}
          />
        );
      case 'sensor':
        return (
          <SensorPage
            mode={mode}
            role={role}
            devices={devices}
            scenario={scenario}
          />
        );
      case 'dasar-perhitungan':
        return <DasarPerhitunganPage />;
      case 'prediksi':
        return (
          <PrediksiPage mode={mode} devices={devices} scenario={scenario} />
        );
      case 'rekomendasi':
        return <RekomendasiPage mode={mode} items={hidrologi} />;
      case 'verifikasi':
        return <VerifikasiPage mode={mode} role={role} devices={devices} />;
      case 'riwayat':
        return (
          <RiwayatPage mode={mode} devices={devices} scenario={scenario} />
        );
      case 'panduan':
        return <PanduanPage />;
      case 'profil':
        return <ProfilPage mode={mode} role={role} authUser={authUser} />;
      case 'pengaturan':
        return (
          <PengaturanPage
            mode={mode}
            role={role}
            devices={devices}
            onDevicesChanged={() => void fetchLiveDevices()}
          />
        );
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between border-b border-[#e4ebe7] px-5 py-4">
        <button
          type="button"
          onClick={() => selectSection('ringkasan')}
          className="flex min-h-[48px] items-center gap-3 text-left"
        >
          <BrandLogo size="sm" />
          <div className="min-w-0">
            <div className="truncate text-sm font-bold tracking-tight text-[#102019]">
              {APP_IDENTITY.name}
            </div>
            <div className="truncate text-xs text-[#647b73]">
              {APP_IDENTITY.location}
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#435a52] hover:bg-[#f5f8f6] lg:hidden"
          aria-label="Tutup menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav
        className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
        aria-label="Navigasi dasbor"
      >
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectSection(item.id)}
              className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#eff6f2] text-[#15704c]'
                  : 'text-[#435a52] hover:bg-[#f5f8f6] hover:text-[#102019]'
              }`}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-[#e4ebe7] p-4">
        <div className="text-xs text-[#647b73]">
          Peran: <strong className="text-[#102019]">{ROLE_LABELS[role]}</strong>
          {mode === 'auth' && authUser?.email && (
            <div className="mt-0.5 truncate text-[11px]">{authUser.email}</div>
          )}
        </div>
        <button
          type="button"
          onClick={onExit}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#e4ebe7] bg-white px-3 text-xs font-semibold text-[#435a52] hover:bg-[#f5f8f6] hover:text-[#102019]"
        >
          <LogOut className="h-4 w-4" />
          <span>{mode === 'demo' ? 'Keluar demo' : 'Keluar akun'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f5f8f6] text-[#102019] print:bg-white">
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 lg:border-r lg:border-[#e4ebe7] print:hidden">
        {sidebarContent}
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden print:hidden">
          <div
            className="fixed inset-0 bg-[#102019]/35"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] border-r border-[#e4ebe7] bg-white">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="pb-20 lg:pb-0 lg:pl-64 print:pb-0 print:pl-0">
        {isOffline && (
          <div
            role="alert"
            className="flex items-center justify-center gap-2 bg-[#b91c1c] px-4 py-2 text-xs font-semibold text-white print:hidden"
          >
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>
              Koneksi internet terputus (offline). Anda melihat tampilan sesi terakhir.
            </span>
          </div>
        )}

        <header className="sticky top-0 z-20 border-b border-[#e4ebe7] bg-white print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <BrandLogo size="sm" className="h-8 w-8 lg:hidden" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  {mode === 'demo' ? (
                    <span className="font-bold text-[#8a5a2b]">
                      MODE DEMO · SIMULASI
                    </span>
                  ) : (
                    <span className="font-bold text-[#15704c]">
                      {APP_IDENTITY.name}
                    </span>
                  )}
                  <span className="text-[#c9d5ce]" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-medium text-[#102019]">
                    {ROLE_LABELS[role]}
                  </span>
                </div>
                <p className="truncate text-[11px] text-[#647b73]">
                  {mode === 'demo'
                    ? 'Data tidak menyentuh database asli dan dapat direset.'
                    : authUser?.email ?? APP_IDENTITY.location}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {mode === 'demo' ? (
                <>
                  {onOpenRoleModal && (
                    <button
                      type="button"
                      onClick={onOpenRoleModal}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e4ebe7] bg-white px-3 text-xs font-semibold text-[#102019] hover:border-[#15704c] whitespace-nowrap"
                    >
                      <RefreshCw className="h-3.5 w-3.5 text-[#15704c]" />
                      <span>Ganti peran</span>
                    </button>
                  )}
                  {onResetDemo && (
                    <button
                      type="button"
                      onClick={onResetDemo}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e4ebe7] bg-white px-3 text-xs font-semibold text-[#435a52] hover:border-[#8a5a2b] hover:text-[#102019] whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset</span>
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => void fetchLiveDevices()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e4ebe7] bg-white px-3 text-xs font-semibold text-[#102019] hover:border-[#15704c] whitespace-nowrap"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#15704c]" />
                  <span>Muat ulang</span>
                </button>
              )}
              <button
                type="button"
                onClick={onExit}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#15704c] px-3.5 text-xs font-semibold text-white hover:bg-[#0e4a33] whitespace-nowrap lg:hidden"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          </div>

          {mode === 'demo' && demoSession && onChangeScenario && (
            <div className="flex flex-wrap items-center gap-2 border-t border-[#e4ebe7] bg-[#f5f8f6] px-4 py-2 sm:px-6">
              <span className="shrink-0 text-xs font-medium text-[#435a52]">
                Skenario SIMULASI:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {SCENARIOS.map((sc) => {
                  const active = demoSession.scenario === sc;
                  return (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => onChangeScenario(sc)}
                      className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#15704c] text-white'
                          : 'border border-[#e4ebe7] bg-white text-[#435a52] hover:border-[#15704c] hover:text-[#102019]'
                      }`}
                    >
                      {SCENARIO_LABELS[sc]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 print:max-w-none print:p-0">
          <Suspense fallback={<ModuleLoadingFallback />}>
            {renderSection()}
          </Suspense>
        </main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#e4ebe7] bg-white lg:hidden print:hidden"
        aria-label="Navigasi bawah"
      >
        <div className="grid grid-cols-5">
          {MOBILE_PRIMARY_IDS.map((id) => {
            const item = NAV_ITEMS.find((n) => n.id === id)!;
            const Icon = item.icon;
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => selectSection(id)}
                className={`flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                  active ? 'text-[#15704c]' : 'text-[#647b73]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#647b73]"
          >
            <Menu className="h-5 w-5" />
            <span>Menu</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
