import { DemoDeviceReading, DemoScenario, MoistureCalibrationItem } from '../types';
import { getWaterTableStatus } from '../lib/waterStatus';
import {
  computeRainfall7d,
  computeWaterTableTrend,
} from '../lib/analytics';
import { tanggalWib, type DataHarian } from '../lib/hidrologi';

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
  rainfall7d?: number | null;
  waterTrendCmPerDay?: number | null;
}

/** Konversi indeks relatif (%) ke perkiraan nilai ADC mentah 12-bit (SIMULASI, DRY=3200, WET=1400). */
function simulateAdcFromIndex(pct: number | null): number | null {
  if (pct === null) return null;
  return Math.round(3200 - (Math.max(0, Math.min(100, pct)) / 100) * (3200 - 1400));
}

const SCENARIO_DATA: Record<DemoScenario, RawNode[]> = {
  // Kemarau baru mulai: muka air masih dalam batas tetapi surut dengan laju berbeda.
  awal_kemarau: [
    {
      deviceId: 'GS-JBI-001',
      name: 'Titik Gambut Tanjung',
      village: 'Tanjung, Kumpeh',
      lat: -1.491,
      lng: 103.854,
      online: true,
      lastSeenText: '2 menit lalu (SIMULASI)',
      soilMoisture: 61.2,
      waterTableDepth: 34.0,
      soilTemperature: 29.1,
      rainfall: 0.0,
    },
    {
      deviceId: 'GS-JBI-002',
      name: 'Titik Gambut Arang-Arang',
      village: 'Arang-Arang, Kumpeh Ulu',
      lat: -1.531,
      lng: 103.802,
      online: true,
      lastSeenText: '4 menit lalu (SIMULASI)',
      soilMoisture: 57.4,
      waterTableDepth: 35.0,
      soilTemperature: 29.6,
      rainfall: 0.0,
    },
    {
      deviceId: 'GS-JBI-003',
      name: 'Titik Gambut Puding',
      village: 'Puding, Kumpeh',
      lat: -1.462,
      lng: 103.908,
      online: true,
      lastSeenText: '3 menit lalu (SIMULASI)',
      soilMoisture: 52.8,
      waterTableDepth: 38.0,
      soilTemperature: 29.3,
      rainfall: 0.0,
    },
  ],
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

/** Contoh tindakan sekat kanal untuk halaman Uji Sekat (SIMULASI). */
export const DEMO_TINDAKAN = {
  titikTindakan: 'GS-JBI-001',
  titikPembanding: 'GS-JBI-002',
  hariLalu: 10,
} as const;

export const DEMO_HARI = 60;

interface PolaAir {
  sy: number; // daya simpan air yang dipakai simulasi
  surut: (hariLalu: number) => number; // cm/hari tanpa hujan
  hujan: Record<number, number>; // hari yang lalu -> mm
}

/** Pola surut dan hujan tiap titik. Angka simulasi, bukan hasil ukur. */
function getPolaAir(deviceId: string, scenario: DemoScenario): PolaAir {
  const no = Number(deviceId.slice(-1)) || 1;
  const sy = [0.16, 0.18, 0.14][no - 1] ?? 0.15;
  switch (scenario) {
    case 'awal_kemarau':
      return {
        sy,
        // Sekat di titik 1 dipasang 10 hari lalu: surutnya melambat, titik 2 tidak
        surut: (h) => {
          if (h >= 30) return [1.2, 1.2, 1.5][no - 1];
          if (no === 1) return h < DEMO_TINDAKAN.hariLalu ? 0.6 : 1.1;
          if (no === 2) return h < DEMO_TINDAKAN.hariLalu ? 1.1 : 1.15;
          return 0.4;
        },
        hujan: { 56: 18, 50: 20, 44: 16, 38: 19, 33: 17 },
      };
    case 'pengeringan':
      return {
        sy,
        surut: (h) => (h < 30 ? [1.3, 1.6, 0.9][no - 1] : 1.4),
        hujan: { 57: 20, 51: 24, 45: 18, 39: 25, 34: 22, 5: 1 },
      };
    case 'pembasahan':
      return {
        sy,
        surut: () => [0.9, 0.8, 1.0][no - 1],
        hujan: {
          58: 12, 50: 12, 44: 12, 38: 12, 33: 12, 28: 11, 24: 10, 20: 12,
          16: 11, 12: 11, 9: 5, 6: 10, 4: 7, 2: 12, 1: 4, 0: 3,
        },
      };
    default:
      return {
        sy,
        surut: () => [0.69, 0.61, 0.79][no - 1],
        hujan: { 58: 11, 48: 12, 38: 10, 28: 12, 18: 11, 8: 11, 4: 0.8, 0: 0.4 },
      };
  }
}

/**
 * Riwayat harian SIMULASI, indeks = berapa hari yang lalu (0 = sekarang).
 * Disusun dari neraca air sederhana lalu digeser agar berakhir tepat di nilai
 * kartu, sehingga grafik, prediksi, dan sisa hari memakai angka yang sama.
 */
function buatDeretHarian(node: RawNode, scenario: DemoScenario) {
  const pola = getPolaAir(node.deviceId, scenario);
  const no = Number(node.deviceId.slice(-1)) || 1;
  const air: number[] = new Array(DEMO_HARI + 1).fill(0);
  const hujan: number[] = new Array(DEMO_HARI + 1).fill(0);
  for (let h = DEMO_HARI - 1; h >= 0; h--) {
    hujan[h] = pola.hujan[h] ?? 0;
    air[h] = air[h + 1] + pola.surut(h) - hujan[h] / (pola.sy * 10);
  }
  const geser = (node.waterTableDepth ?? 34) - air[0];
  return {
    hujan,
    // Riak kecil (maks 0,25 cm) meniru ketidakteraturan bacaan harian
    air: air.map((v, h) =>
      Math.max(0, v + geser + (h === 0 ? 0 : 0.25 * Math.sin(h * 2.4 + no * 1.7)))
    ),
  };
}

/** Data harian SIMULASI 60 hari untuk Sisa Hari Aman, kebutuhan air, dan uji sekat. */
export function getDemoHarian(deviceId: string, scenario: DemoScenario): DataHarian[] {
  const nodes = SCENARIO_DATA[scenario];
  const node = nodes.find((n) => n.deviceId === deviceId) ?? nodes[0];
  const deret = buatDeretHarian(node, scenario);
  const now = Date.now();
  const hasil: DataHarian[] = [];
  for (let h = DEMO_HARI; h >= 0; h--) {
    const rusak = node.waterTableDepth === null && h < 3;
    hasil.push({
      tanggal: tanggalWib(new Date(now - h * 24 * 3600 * 1000)),
      mukaAir: rusak ? null : Math.round(deret.air[h] * 10) / 10,
      hujan: rusak ? null : deret.hujan[h],
    });
  }
  return hasil;
}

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
  const count = range === '24h' ? 25 : range === '7d' ? 29 : 31;
  const stepHours = totalHours / (count - 1);
  const now = Date.now();
  const deret = buatDeretHarian(node, scenario);
  const airSekarang = deret.air[0];
  const baseMoist = node.soilMoisture ?? 58;
  const baseTemp = node.soilTemperature ?? 28;
  const broken = node.waterTableDepth === null;

  // Muka air di antara dua hari dihubungkan garis lurus
  const airPada = (jamLalu: number) => {
    const h = Math.min(DEMO_HARI, jamLalu / 24);
    const k = Math.floor(h);
    const lanjut = deret.air[Math.min(k + 1, DEMO_HARI)];
    return deret.air[k] + (lanjut - deret.air[k]) * (h - k);
  };
  // Hujan tiap hari jatuh dalam 6 jam (jam ke-6 sampai ke-12 sebelum akhir hari itu)
  const hujanAntara = (jamLaluAkhir: number) => {
    let mm = 0;
    for (let h = 0; h <= DEMO_HARI; h++) {
      if (!deret.hujan[h]) continue;
      const a = Math.max(h * 24 + 6, jamLaluAkhir);
      const b = Math.min(h * 24 + 12, jamLaluAkhir + stepHours);
      if (b > a) mm += (deret.hujan[h] * (b - a)) / 6;
    }
    return mm;
  };

  const points: HistoryPoint[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const jamLalu = i * stepHours;
    const ts = new Date(now - jamLalu * 3600 * 1000);
    const air = airPada(jamLalu);
    const riak = i === 0 ? 0 : Math.sin(jamLalu * 0.9 + (deviceId.charCodeAt(deviceId.length - 1) || 1));
    const brokenPoint = broken && i < 3;
    const depthVal = brokenPoint ? null : Math.round(air * 10) / 10;
    const moistVal = brokenPoint
      ? null
      : Math.min(98, Math.max(18, Math.round((baseMoist - (air - airSekarang) * 0.6 + riak * 0.8) * 10) / 10));
    const tempVal =
      broken && i > 0 && i % 5 === 0
        ? null
        : Math.round((baseTemp + (i === 0 ? 0 : Math.sin(jamLalu * 0.26) * 0.9)) * 10) / 10;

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
      rainfall: brokenPoint ? null : Math.round(hujanAntara(jamLalu) * 10) / 10,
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
    case 'awal_kemarau':
      return 'Muka air masih dalam batas tetapi mulai surut. Titik yang paling dalam belum tentu yang paling dulu melewati batas.';
    case 'pengeringan':
      return 'Muka air turun melewati batas 40 cm, kelembapan relatif turun, dan curah hujan minim.';
    case 'pembasahan':
      return 'Curah hujan tinggi mendorong muka air naik mendekati permukaan lahan gambut.';
    case 'sensor_rusak':
      return 'Sebagian nilai sensor dikirim sebagai null (bukan 0) dan satu unit berstatus offline sehingga status muka air tidak dapat dihitung.';
  }
}
