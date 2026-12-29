import { withBase } from './lib/basePath';
import type { DataHarian, RingkasanHidrologi } from './lib/hidrologi';
import type { WaterTableStatus } from './lib/waterStatus';

export const APP_IDENTITY = {
  name: 'GAMBUT-SENTINEL',
  slogan: 'Pantau air, jaga gambut',
  subtitle: 'Pemantauan Hidrologi Gambut',
  location: 'Muaro Jambi, Jambi',
  logoPath: withBase('/assets/gambut-sentinel-logo.png'),
  faviconPath: withBase('/favicon.png'),
  stage: 'Perbaikan Tahap 1–3 & 5 — Siap Pakai',
} as const;

export type UserRole = 'admin' | 'petugas' | 'tamu';
export type UserStatus = 'menunggu' | 'disetujui' | 'ditolak';

export interface AuthUserProfile {
  id: number;
  email: string;
  displayName: string | null;
  role: UserRole;
  status: UserStatus;
  createdAt?: string;
}

export type DemoScenario =
  | 'normal'
  | 'awal_kemarau'
  | 'pengeringan'
  | 'pembasahan'
  | 'sensor_rusak';

export type AppSection =
  | 'ringkasan'
  | 'sisa-hari'
  | 'uji-sekat'
  | 'peta'
  | 'sensor'
  | 'dasar-perhitungan'
  | 'prediksi'
  | 'rekomendasi'
  | 'verifikasi'
  | 'riwayat'
  | 'panduan'
  | 'profil'
  | 'pengaturan';

export interface DemoSession {
  active: true;
  role: UserRole;
  scenario: DemoScenario;
  startedAt: string;
}

export interface DemoDeviceReading {
  deviceId: string;
  name: string;
  village: string;
  lat: number;
  lng: number;
  online: boolean;
  lastSeenText: string;
  soilMoisture: number | null; // indeks relatif (%) belum dikalibrasi untuk gambut
  soilMoistureAdc: number | null; // nilai ADC mentah 12-bit (0-4095)
  waterTableDepth: number | null; // cm di bawah permukaan (positif = makin dalam)
  soilTemperature: number | null; // °C (data saja)
  rainfall: number | null; // mm sejak kiriman sebelumnya
  rainfall7d: number | null; // mm akumulasi dari hari yang memiliki data dalam 7 hari terakhir
  rainfall7dDays: number; // cakupan hari valid (0..7)
  rainfall7dLabel: string; // mis. "data 2 dari 7 hari"
  waterTrendCmPerDay: number | null; // regresi linear seluruh titik valid (hanya jika riwayat >= 7 hari)
  waterTrendSpanDays: number;
  waterTrendLabel: string;
  waterTableStatus: WaterTableStatus;
  simulated: boolean;
}

/** Perangkat beserta data harian dan hasil hitungan Ramal & Takar. */
export interface HidrologiPerangkat {
  device: DemoDeviceReading;
  harian: DataHarian[];
  hidrologi: RingkasanHidrologi;
}

export interface MoistureCalibrationItem {
  id: number;
  deviceId: string;
  sampledAt: string;
  adcRaw: number;
  wetWeightG: number;
  dryWeightG: number;
  gravimetricPct: number;
  notes: string | null;
  authorEmail?: string;
  authorName?: string | null;
  isSimulated?: boolean;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'warning';
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  petugas: 'Petugas Lapangan',
  tamu: 'Tamu / Masyarakat',
};

export const SCENARIO_LABELS: Record<DemoScenario, string> = {
  normal: 'Normal',
  awal_kemarau: 'Awal kemarau',
  pengeringan: 'Pengeringan',
  pembasahan: 'Pembasahan',
  sensor_rusak: 'Sensor rusak',
};
