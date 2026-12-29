export type PfviHazardClass = 'Low' | 'Moderate' | 'High' | 'Extreme';

export interface PfviInput {
  /** PFVI hari sebelumnya (0 = jenuh, 300 = defisit kelembapan tertinggi). */
  prevPfvi: number | null | undefined;
  /** Suhu udara maksimum harian T_m (°C). BUKAN suhu tanah. */
  maxAirTempC: number | null | undefined;
  /** Curah hujan tahunan lokasi R_0 (mm/tahun). Contoh studi Riau: ~2500 mm/tahun. */
  annualRainfallMm: number | null | undefined;
  /** Curah hujan harian R^t (mm/hari). */
  dailyRainfallMm: number | null | undefined;
  /** Curah hujan hari sebelumnya R^{t-1} (mm/hari) untuk aturan hari hujan pertama vs lanjutan. */
  prevDailyRainfallMm: number | null | undefined;
  /** Fraksi kadar air ternormalisasi theta^t (0..1) antara titik layu & jenuh. */
  normalizedMoistureTheta: number | null | undefined;
}

export interface PfviResult {
  valid: true;
  df: number;
  rf: number;
  wtf: number;
  rawPfvi: number;
  pfvi: number;
  hazardClass: PfviHazardClass;
  hazardLabelId: string;
  isFirstRainyDay: boolean;
}

export interface PfviInvalidResult {
  valid: false;
  reason: string;
  hazardLabelId: 'Tidak dapat dihitung';
}

export const PFVI_REFERENCE = {
  citation:
    'Taufik, M.; Haikal, M.; Widyastuti, M.T.; Arif, C.; Santikayasa, I.P. (2023). The Impact of Rewetting Peatland on Fire Hazard in Riau, Indonesia. Sustainability 2023, 15, 2169.',
  doiUrl: 'https://doi.org/10.3390/su15032169',
  rainThresholdMm: 5.1,
  riauExampleR0Mm: 2500,
  studyLocationNote:
    'Studi dilakukan di Provinsi Riau (bukan Muaro Jambi) dengan keluaran model cuaca WRF yang dikalibrasi terhadap stasiun Pekanbaru (>100 km dari lokasi studi). Parameter tanah WRF juga memakai parameter tanah mineral.',
  missingDataNote:
    'Perhitungan otomatis dari data ESP32 belum diaktifkan karena perangkat saat ini belum memiliki sensor suhu udara maksimum (T_m), belum ada angka curah hujan tahunan lokal (R_0) Muaro Jambi yang terverifikasi, dan nilai kelembapan sensor kapasitif belum ternormalisasi ke rentang theta 0–1 (antara titik layu dan jenuh gambut).',
} as const;

export const PFVI_CLASS_LABELS_ID: Record<PfviHazardClass, string> = {
  Low: 'Rendah (Low, 0–75)',
  Moderate: 'Sedang (Moderate, 76–150)',
  High: 'Tinggi (High, 151–225)',
  Extreme: 'Ekstrem (Extreme, 226–300)',
};

export function classifyPfvi(pfvi: number): PfviHazardClass {
  // Paper p. 4: low (0–75), moderate (76–150), high (151–225), extreme (226–300); PFVI > 225 = extreme.
  if (pfvi <= 75) return 'Low';
  if (pfvi <= 150) return 'Moderate';
  if (pfvi <= 225) return 'High';
  return 'Extreme';
}

function isFiniteNumber(v: number | null | undefined): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

/**
 * Persamaan (2) — Drought Factor (DF^t):
 * DF^t = (300 - PFVI^{t-1}) * ((0.4982 * e^(0.0905 * T_m + 1.6096) - 4.268) * 10^-3) / (1 + 10.88 * e^(-0.001736 * R_0))
 */
export function computePfviDroughtFactor(
  prevPfvi: number,
  maxAirTempC: number,
  annualRainfallMm: number
): number {
  const num =
    (0.4982 * Math.exp(0.0905 * maxAirTempC + 1.6096) - 4.268) * 1e-3;
  const den = 1 + 10.88 * Math.exp(-0.001736 * annualRainfallMm);
  return (300 - prevPfvi) * (num / den);
}

/**
 * Persamaan (3) — Rainfall Factor (RF^t):
 * - R^t - 5.1, jika R^t >= 5.1 mm/hari dan hari hujan pertama (R^{t-1} < 5.1)
 * - R^t, jika R^t >= 5.1 mm/hari dan hari hujan lanjutan (R^{t-1} >= 5.1)
 * - 0, jika R^t < 5.1 mm/hari
 */
export function computePfviRainfallFactor(
  dailyRainfallMm: number,
  prevDailyRainfallMm: number
): { rf: number; isFirstRainyDay: boolean } {
  if (dailyRainfallMm < PFVI_REFERENCE.rainThresholdMm) {
    return { rf: 0, isFirstRainyDay: false };
  }
  const isFirstRainyDay = prevDailyRainfallMm < PFVI_REFERENCE.rainThresholdMm;
  return {
    rf: isFirstRainyDay
      ? dailyRainfallMm - PFVI_REFERENCE.rainThresholdMm
      : dailyRainfallMm,
    isFirstRainyDay,
  };
}

/**
 * Persamaan (4) — Water Table Factor (WTF^t):
 * WTF^t = 5.67 - 0.116 * ((1 - theta^t) * 300)
 */
export function computePfviWaterTableFactor(normalizedMoistureTheta: number): number {
  return 5.67 - 0.116 * ((1 - normalizedMoistureTheta) * 300);
}

/**
 * Persamaan (1) — Pembaruan harian PFVI:
 * PFVI^t = PFVI^{t-1} + DF^t - RF^t - WTF^t   (rentang 0..300)
 */
export function calculatePfvi(input: PfviInput): PfviResult | PfviInvalidResult {
  if (
    !isFiniteNumber(input.prevPfvi) ||
    !isFiniteNumber(input.maxAirTempC) ||
    !isFiniteNumber(input.annualRainfallMm) ||
    !isFiniteNumber(input.dailyRainfallMm) ||
    !isFiniteNumber(input.prevDailyRainfallMm) ||
    !isFiniteNumber(input.normalizedMoistureTheta)
  ) {
    return {
      valid: false,
      reason: 'Seluruh parameter wajib diisi dengan angka yang valid.',
      hazardLabelId: 'Tidak dapat dihitung',
    };
  }

  if (input.prevPfvi < 0 || input.prevPfvi > 300) {
    return {
      valid: false,
      reason: 'PFVI hari sebelumnya harus berada pada rentang 0–300.',
      hazardLabelId: 'Tidak dapat dihitung',
    };
  }
  if (input.annualRainfallMm <= 0) {
    return {
      valid: false,
      reason: 'Curah hujan tahunan (R0) harus lebih dari 0 mm/tahun.',
      hazardLabelId: 'Tidak dapat dihitung',
    };
  }
  if (input.dailyRainfallMm < 0 || input.prevDailyRainfallMm < 0) {
    return {
      valid: false,
      reason: 'Curah hujan harian tidak boleh bernilai negatif.',
      hazardLabelId: 'Tidak dapat dihitung',
    };
  }
  if (input.normalizedMoistureTheta < 0 || input.normalizedMoistureTheta > 1) {
    return {
      valid: false,
      reason: 'Fraksi kelembapan ternormalisasi (theta) harus pada rentang 0–1.',
      hazardLabelId: 'Tidak dapat dihitung',
    };
  }

  const df = computePfviDroughtFactor(
    input.prevPfvi,
    input.maxAirTempC,
    input.annualRainfallMm
  );
  const { rf, isFirstRainyDay } = computePfviRainfallFactor(
    input.dailyRainfallMm,
    input.prevDailyRainfallMm
  );
  const wtf = computePfviWaterTableFactor(input.normalizedMoistureTheta);

  const rawPfvi = input.prevPfvi + df - rf - wtf;
  const clampedPfvi = Math.min(300, Math.max(0, rawPfvi));
  const hazardClass = classifyPfvi(clampedPfvi);

  return {
    valid: true,
    df: round2(df),
    rf: round2(rf),
    wtf: round2(wtf),
    rawPfvi: round2(rawPfvi),
    pfvi: round2(clampedPfvi),
    hazardClass,
    hazardLabelId: PFVI_CLASS_LABELS_ID[hazardClass],
    isFirstRainyDay,
  };
}
