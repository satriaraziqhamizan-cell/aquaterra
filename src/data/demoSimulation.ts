import { DemoDeviceReading, DemoScenario, MoistureCalibrationItem } from '../types';
import { getWaterTableStatus } from '../lib/waterStatus';
import {
  computeRainfall7d,
  computeWaterTableTrend,
} from '../lib/analytics';

export interface HistoryPoint {
  id: string;
  messageId: string;
  deviceId: string;
  recordedAt: string;
  receivedAt: string;
  soilMoisture: number | null;
  soilMoistureAdc: number | null;
  waterTableDepth: number | null;
  soilTemperature: number | null;
  rainfall: number | null;
  isSimulated: boolean;
}

export interface DemoAlertItem {
  id: number;
  deviceId: string;
  level: string;
  category: 'lingkungan' | 'teknis';
  title: string;
  message: string;
  acknowledged: boolean;
  createdAt: string;
  isSimulated: boolean;
}

export interface DemoVerificationItem {
  id: number;
  deviceId: string;
  observedAt: string;
  latitude: number | null;
  longitude: number | null;
  photoUrl: string | null;
  condition: 'normal' | 'kering' | 'basah' | 'sensor_bermasalah';
  notes: string;
  actionTaken: string;
  authorName: string | null;
  authorEmail: string;
  isSimulated: boolean;
}

interface RawNode {
  deviceId: string;
  name: string;
  village: string;
  lat: number;
  lng: number;
  online: boolean;
  lastSeenText: string;
  soilMoisture: number | null;
  waterTableDepth: number | null;
  soilTemperature: number | null;
  rainfall: number | null;
  rainfall7d: number | null;
  waterTrendCmPerDay: number | null;
}

/** Konversi indeks relatif (%) ke perkiraan nilai ADC mentah 12-bit (SIMULASI, DRY=3200, WET=1400). */
function simulateAdcFromIndex(pct: number | null): number | null {
  if (pct === null) return null;
  return Math.round(3200 - (Math.max(0, Math.min(100, pct)) / 100) * (3200 - 1400));
}

const SCENARIO_DATA: Record<DemoScenario, RawNode[]> = {
  normal: [
    {
      deviceId: 'GS-JBI-001',
      name: 'Titik Gambut Tanjung',
      village: 'Tanjung, Kumpeh',
      lat: -1.491,
      lng: 103.854,
      online: true,
      lastSeenText: '2 menit lalu (SIMULASI)',
      soilMoisture: 72.4,
      waterTableDepth: 22.5,
      soilTemperature: 27.8,
      rainfall: 1.2,
      rainfall7d: 48.0,
      waterTrendCmPerDay: -0.4,
    },
    {
      deviceId: 'GS-JBI-002',
      name: 'Titik Gambut Arang-Arang',
      village: 'Arang-Arang, Kumpeh Ulu',
      lat: -1.531,
      lng: 103.802,
      online: true,
      lastSeenText: '4 menit lalu (SIMULASI)',
      soilMoisture: 67.8,
      waterTableDepth: 29.0,
      soilTemperature: 28.4,
      rainfall: 0.6,
      rainfall7d: 41.5,
      waterTrendCmPerDay: 0.2,
    },
    {
      deviceId: 'GS-JBI-003',
      name: 'Titik Gambut Puding',
      village: 'Puding, Kumpeh',
      lat: -1.462,
      lng: 103.908,
      online: true,
      lastSeenText: '3 menit lalu (SIMULASI)',
      soilMoisture: 75.1,
      waterTableDepth: 18.4,
      soilTemperature: 27.2,
      rainfall: 1.8,
      rainfall7d: 53.0,
      waterTrendCmPerDay: -0.6,
    },
  ],
  pengeringan: [
    {
      deviceId: 'GS-JBI-001',
      name: 'Titik Gambut Tanjung',
      village: 'Tanjung, Kumpeh',
      lat: -1.491,
      lng: 103.854,
      online: true,
      lastSeenText: '2 menit lalu (SIMULASI)',
      soilMoisture: 39.2,
      waterTableDepth: 56.8,
      soilTemperature: 32.1,
      rainfall: 0.0,
      rainfall7d: 4.5,
      waterTrendCmPerDay: 2.6,
    },
    {
      deviceId: 'GS-JBI-002',
      name: 'Titik Gambut Arang-Arang',
      village: 'Arang-Arang, Kumpeh Ulu',
      lat: -1.531,
      lng: 103.802,
      online: true,
      lastSeenText: '3 menit lalu (SIMULASI)',
      soilMoisture: 32.5,
      waterTableDepth: 68.2,
      soilTemperature: 33.4,
      rainfall: 0.0,
      rainfall7d: 1.0,
      waterTrendCmPerDay: 3.1,
    },
    {
      deviceId: 'GS-JBI-003',
      name: 'Titik Gambut Puding',
      village: 'Puding, Kumpeh',
      lat: -1.462,
      lng: 103.908,
      online: true,
      lastSeenText: '5 menit lalu (SIMULASI)',
      soilMoisture: 46.8,
      waterTableDepth: 44.3,
      soilTemperature: 31.2,
      rainfall: 0.0,
      rainfall7d: 8.2,
      waterTrendCmPerDay: 1.8,
    },
  ],
  pembasahan: [
    {
      deviceId: 'GS-JBI-001',
      name: 'Titik Gambut Tanjung',
      village: 'Tanjung, Kumpeh',
      lat: -1.491,
      lng: 103.854,
      online: true,
      lastSeenText: '1 menit lalu (SIMULASI)',
      soilMoisture: 86.5,
      waterTableDepth: 6.4,
      soilTemperature: 25.9,
      rainfall: 6.8,
      rainfall7d: 78.4,
      waterTrendCmPerDay: -1.9,
    },
    {
      deviceId: 'GS-JBI-002',
      name: 'Titik Gambut Arang-Arang',
      village: 'Arang-Arang, Kumpeh Ulu',
      lat: -1.531,
      lng: 103.802,
      online: true,
      lastSeenText: '2 menit lalu (SIMULASI)',
      soilMoisture: 82.1,
      waterTableDepth: 11.2,
      soilTemperature: 26.3,
      rainfall: 5.2,
      rainfall7d: 69.0,
      waterTrendCmPerDay: -1.4,
    },
    {
      deviceId: 'GS-JBI-003',
      name: 'Titik Gambut Puding',
      village: 'Puding, Kumpeh',
      lat: -1.462,
      lng: 103.908,
      online: true,
      lastSeenText: '2 menit lalu (SIMULASI)',
      soilMoisture: 89.0,
      waterTableDepth: 3.5,
      soilTemperature: 25.4,
      rainfall: 8.4,
      rainfall7d: 84.6,
      waterTrendCmPerDay: -2.2,
    },
  ],
  sensor_rusak: [
    {
      deviceId: 'GS-JBI-001',
      name: 'Titik Gambut Tanjung',
      village: 'Tanjung, Kumpeh',
      lat: -1.491,
      lng: 103.854,
      online: true,
      lastSeenText: '3 menit lalu (SIMULASI)',
      soilMoisture: null,
      waterTableDepth: null,
      soilTemperature: 28.9,
      rainfall: 0.0,
      rainfall7d: 26.0,
      waterTrendCmPerDay: null,
    },
    {
      deviceId: 'GS-JBI-002',
      name: 'Titik Gambut Arang-Arang',
      village: 'Arang-Arang, Kumpeh Ulu',
      lat: -1.531,
      lng: 103.802,
      online: false,
      lastSeenText: '52 menit lalu — offline (SIMULASI)',
      soilMoisture: 54.0,
      waterTableDepth: 38.5,
      soilTemperature: null,
      rainfall: null,
      rainfall7d: 19.5,
      waterTrendCmPerDay: 0.7,
    },
    {
      deviceId: 'GS-JBI-003',
      name: 'Titik Gambut Puding',
      village: 'Puding, Kumpeh',
      lat: -1.462,
      lng: 103.908,
      online: true,
      lastSeenText: '4 menit lalu (SIMULASI)',
      soilMoisture: 63.4,
      waterTableDepth: 31.2,
      soilTemperature: 28.1,
      rainfall: 0.4,
      rainfall7d: 32.0,
      waterTrendCmPerDay: 0.1,
    },
  ],
};

export function getDemoDevices(scenario: DemoScenario): DemoDeviceReading[] {
  return SCENARIO_DATA[scenario].map((node) => {
    const history30d = getDemoHistory(node.deviceId, scenario, '30d');
    const rainSummary = computeRainfall7d(
      history30d.map((h) => ({ recordedAt: h.recordedAt, value: h.rainfall }))
    );
    const trendSummary = computeWaterTableTrend(
      history30d.map((h) => ({
        recordedAt: h.recordedAt,
        value: h.waterTableDepth,
      }))
    );

    return {
      ...node,
      soilMoistureAdc: simulateAdcFromIndex(node.soilMoisture),
      rainfall7d: rainSummary.totalMm,
      rainfall7dDays: rainSummary.coveredDays,
      rainfall7dLabel: rainSummary.label,
      waterTrendCmPerDay: trendSummary.slopeCmPerDay,
      waterTrendSpanDays: trendSummary.spanDays,
      waterTrendLabel: trendSummary.label,
      waterTableStatus: getWaterTableStatus(node.waterTableDepth),
      simulated: true,
    };
  });
}

export function getDemoHistory(
  deviceId: string,
  scenario: DemoScenario,
  range: '24h' | '7d' | '30d'
): HistoryPoint[] {
  const nodes = SCENARIO_DATA[scenario];
  const node = nodes.find((n) => n.deviceId === deviceId) ?? nodes[0];
  const totalHours = range === '24h' ? 24 : range === '7d' ? 24 * 7 : 24 * 30;
  const count = range === '24h' ? 24 : range === '7d' ? 28 : 30;
  const now = Date.now();
  const baseDepth = node.waterTableDepth ?? 34;
  const baseMoist = node.soilMoisture ?? 58;
  const baseTemp = node.soilTemperature ?? 28;
  const seedOffset = deviceId.charCodeAt(deviceId.length - 1) || 1;

  const points: HistoryPoint[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const frac = (count - 1 - i) / Math.max(count - 1, 1);
    const ts = new Date(now - (i / Math.max(count - 1, 1)) * totalHours * 3600 * 1000);
    const wave = Math.sin((frac * Math.PI * 3) + seedOffset);
    const trend =
      scenario === 'pengeringan'
        ? (frac - 0.5) * (range === '30d' ? 26 : 16)
        : scenario === 'pembasahan'
          ? -(frac - 0.5) * (range === '30d' ? 18 : 10)
          : wave * 2.5;

    const brokenPoint = scenario === 'sensor_rusak' && i < 3;
    const depthVal = brokenPoint
      ? null
      : Math.max(0, Math.round((baseDepth + trend + wave * 1.6) * 10) / 10);
    const moistVal = brokenPoint
      ? null
      : Math.min(98, Math.max(18, Math.round((baseMoist - trend * 0.6 + wave * 2.2) * 10) / 10));
    const tempVal =
      scenario === 'sensor_rusak' && i % 5 === 0
        ? null
        : Math.round((baseTemp + Math.sin(frac * Math.PI * 4) * 1.8) * 10) / 10;

    const rainBase =
      scenario === 'pembasahan'
        ? 4.2 + Math.max(0, wave * 5.2)
        : scenario === 'pengeringan'
          ? i % 9 === 0
            ? 0.4
            : 0
          : i % 4 === 0
            ? 1.8 + Math.max(0, wave * 2.5)
            : 0.2;

    points.push({
      id: `sim-${deviceId}-${range}-${i}`,
      messageId: `sim-msg-${deviceId}-${range}-${i}`,
      deviceId: node.deviceId,
      recordedAt: ts.toISOString(),
      receivedAt: ts.toISOString(),
      soilMoisture: moistVal,
      soilMoistureAdc: simulateAdcFromIndex(moistVal),
      waterTableDepth: depthVal,
      soilTemperature: tempVal,
      rainfall: brokenPoint ? null : Math.round(rainBase * 10) / 10,
      isSimulated: true,
    });
  }
  return points;
}

export function getDemoAlerts(scenario: DemoScenario): DemoAlertItem[] {
  const now = Date.now();
  const iso = (minsAgo: number) => new Date(now - minsAgo * 60000).toISOString();
  if (scenario === 'pengeringan') {
    return [
      {
        id: 101,
        deviceId: 'GS-JBI-002',
        level: 'melewati_batas',
        category: 'lingkungan',
        title: 'Muka air melewati batas 40 cm di GS-JBI-002',
        message: 'Kedalaman 68,2 cm di bawah permukaan (batas PP No. 57 Tahun 2016: 40 cm) [SIMULASI].',
        acknowledged: false,
        createdAt: iso(8),
        isSimulated: true,
      },
      {
        id: 102,
        deviceId: 'GS-JBI-001',
        level: 'melewati_batas',
        category: 'lingkungan',
        title: 'Muka air melewati batas 40 cm di GS-JBI-001',
        message: 'Kedalaman 56,8 cm di bawah permukaan (batas PP No. 57 Tahun 2016: 40 cm) [SIMULASI].',
        acknowledged: false,
        createdAt: iso(22),
        isSimulated: true,
      },
      {
        id: 103,
        deviceId: 'GS-JBI-003',
        level: 'melewati_batas',
        category: 'lingkungan',
        title: 'Muka air melewati batas 40 cm di GS-JBI-003',
        message: 'Kedalaman 44,3 cm di bawah permukaan (batas PP No. 57 Tahun 2016: 40 cm) [SIMULASI].',
        acknowledged: false,
        createdAt: iso(30),
        isSimulated: true,
      },
    ];
  }
  if (scenario === 'sensor_rusak') {
    return [
      {
        id: 201,
        deviceId: 'GS-JBI-001',
        level: 'sensor_rusak',
        category: 'teknis',
        title: 'Sensor bernilai kosong (null) di GS-JBI-001',
        message: 'Muka air mengirim null sehingga status muka air tidak dapat dihitung [SIMULASI].',
        acknowledged: false,
        createdAt: iso(3),
        isSimulated: true,
      },
      {
        id: 202,
        deviceId: 'GS-JBI-002',
        level: 'offline',
        category: 'teknis',
        title: 'Perangkat GS-JBI-002 offline',
        message: 'Tidak ada kiriman data melebihi 3× interval (52 menit lalu) [SIMULASI].',
        acknowledged: false,
        createdAt: iso(35),
        isSimulated: true,
      },
    ];
  }
  // Normal & pembasahan: tidak ada peringatan lingkungan buatan (hanya dari aturan 40 cm)
  return [];
}

export const INITIAL_DEMO_VERIFICATIONS: DemoVerificationItem[] = [
  {
    id: 1,
    deviceId: 'GS-JBI-001',
    observedAt: new Date(Date.now() - 18 * 3600 * 1000).toISOString(),
    latitude: -1.491,
    longitude: 103.854,
    photoUrl: null,
    condition: 'normal',
    notes: 'Permukaan gambut lembap, tidak ada bau asap di sekitar titik pantau [SIMULASI].',
    actionTaken: 'Pembersihan kotoran di corong penakar hujan.',
    authorName: 'Petugas Demo',
    authorEmail: 'demo@gambut-sentinel.id',
    isSimulated: true,
  },
];

export const INITIAL_DEMO_CALIBRATIONS: MoistureCalibrationItem[] = [
  {
    id: 1,
    deviceId: 'GS-JBI-001',
    sampledAt: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(),
    adcRaw: 1920,
    wetWeightG: 162.0,
    dryWeightG: 45.0,
    gravimetricPct: 260.0,
    notes: 'Contoh titik kalibrasi gambut basah (kadar air > 100% basis kering) [SIMULASI].',
    authorName: 'Petugas Demo',
    authorEmail: 'demo@gambut-sentinel.id',
    isSimulated: true,
  },
  {
    id: 2,
    deviceId: 'GS-JBI-001',
    sampledAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
    adcRaw: 2480,
    wetWeightG: 112.5,
    dryWeightG: 45.0,
    gravimetricPct: 150.0,
    notes: 'Contoh titik kalibrasi gambut lebih kering [SIMULASI].',
    authorName: 'Petugas Demo',
    authorEmail: 'demo@gambut-sentinel.id',
    isSimulated: true,
  },
];

export function getScenarioSummary(scenario: DemoScenario): string {
  switch (scenario) {
    case 'normal':
      return 'Muka air berada di atas garis acuan 40 cm (PP 57/2016) dengan kelembapan stabil.';
    case 'pengeringan':
      return 'Muka air turun melewati batas 40 cm, kelembapan relatif turun, dan curah hujan minim.';
    case 'pembasahan':
      return 'Curah hujan tinggi mendorong muka air naik mendekati permukaan lahan gambut.';
    case 'sensor_rusak':
      return 'Sebagian nilai sensor dikirim sebagai null (bukan 0) dan satu unit berstatus offline sehingga status muka air tidak dapat dihitung.';
  }
}
