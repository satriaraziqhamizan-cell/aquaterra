export interface TimedValue {
  recordedAt: string | Date;
  value: number | null;
}

export interface LinearRegressionResult {
  slope: number;
  intercept: number;
  rSquared: number | null;
}

export interface Rainfall7dSummary {
  totalMm: number | null;
  coveredDays: number;
  totalDays: 7;
  sampleCount: number;
  label: string;
}

export interface WaterTrendSummary {
  slopeCmPerDay: number | null;
  spanDays: number;
  pointCount: number;
  enoughData: boolean;
  label: string;
}

export interface ForecastValidationSummary {
  enoughForForecast: boolean;
  spanDays: number;
  totalPoints: number;
  trainCount: number;
  holdoutCount: number;
  slopeCmPerDay: number | null;
  intercept: number | null;
  maeCm: number | null;
  forecasts: Array<{ dayOffset: number; predictedCm: number; dateIso: string }>;
}

const DAY_MS = 24 * 3600 * 1000;
const WIB_OFFSET_MS = 7 * 3600 * 1000; // Asia/Jakarta (UTC+7) untuk cakupan hari lokal Jambi
const SEVEN_DAY_EPS = 1e-6; // Toleransi presisi floating-point untuk rentang tepat 7 hari

function floor1(value: number): number {
  return Math.floor((value + 1e-9) * 10) / 10;
}

function toMs(ts: string | Date): number {
  return ts instanceof Date ? ts.getTime() : Date.parse(ts);
}

function toLocalDayKey(ms: number): string {
  const shifted = new Date(ms + WIB_OFFSET_MS);
  return shifted.toISOString().slice(0, 10);
}

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Regresi linear kuadrat terkecil dari seluruh pasangan (x, y).
 */
export function fitLinearRegression(
  xs: number[],
  ys: number[]
): LinearRegressionResult | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return null;

  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let num = 0;
  let den = 0;
  let ssTot = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    den += dx * dx;
    ssTot += dy * dy;
  }

  if (den === 0) return null;
  const slope = num / den;
  const intercept = meanY - slope * meanX;

  let rSquared: number | null = null;
  if (ssTot > 0) {
    let ssRes = 0;
    for (let i = 0; i < n; i++) {
      const err = ys[i] - (intercept + slope * xs[i]);
      ssRes += err * err;
    }
    rSquared = Math.max(0, 1 - ssRes / ssTot);
  }

  return { slope, intercept, rSquared };
}

/**
 * Ringkasan curah hujan 7 hari beserta cakupan hari yang memiliki data valid.
 * Tidak menyebut "total 7 hari" jika jumlah hari data valid < 7.
 */
export function computeRainfall7d(
  items: TimedValue[],
  nowMs: number = Date.now()
): Rainfall7dSummary {
  const cutoffMs = nowMs - 7 * DAY_MS;
  const validDays = new Set<string>();
  let total = 0;
  let sampleCount = 0;

  for (const item of items) {
    if (item.value === null || !Number.isFinite(item.value)) continue;
    const ms = toMs(item.recordedAt);
    if (Number.isNaN(ms) || ms < cutoffMs || ms > nowMs + DAY_MS) continue;
    total += item.value;
    sampleCount++;
    validDays.add(toLocalDayKey(ms));
  }

  if (sampleCount === 0) {
    return {
      totalMm: null,
      coveredDays: 0,
      totalDays: 7,
      sampleCount: 0,
      label: 'data 0 dari 7 hari',
    };
  }

  const coveredDays = Math.min(7, validDays.size);
  return {
    totalMm: roundTo(total, 1),
    coveredDays,
    totalDays: 7,
    sampleCount,
    label: `data ${coveredDays} dari 7 hari`,
  };
}

/**
 * Tren kedalaman muka air (cm/hari) berbasis regresi linear dari SELURUH titik valid.
 * Hanya ditampilkan jika rentang riwayat >= 7 hari. Tanpa status atau peringatan.
 */
export function computeWaterTableTrend(items: TimedValue[]): WaterTrendSummary {
  const valid = items
    .map((item) => ({ ms: toMs(item.recordedAt), y: item.value }))
    .filter(
      (p): p is { ms: number; y: number } =>
        !Number.isNaN(p.ms) && p.y !== null && Number.isFinite(p.y)
    )
    .sort((a, b) => a.ms - b.ms);

  if (valid.length < 2) {
    return {
      slopeCmPerDay: null,
      spanDays: 0,
      pointCount: valid.length,
      enoughData: false,
      label: 'Data belum cukup (riwayat < 7 hari)',
    };
  }

  const startMs = valid[0].ms;
  const endMs = valid[valid.length - 1].ms;
  const spanDays = (endMs - startMs) / DAY_MS;

  if (spanDays < 7 - SEVEN_DAY_EPS) {
    const floored = floor1(spanDays);
    return {
      slopeCmPerDay: null,
      spanDays: floored,
      pointCount: valid.length,
      enoughData: false,
      label: `Data belum cukup (${floored.toFixed(1)} dari 7 hari)`,
    };
  }

  const xs = valid.map((p) => (p.ms - startMs) / DAY_MS);
  const ys = valid.map((p) => p.y);
  const reg = fitLinearRegression(xs, ys);
  if (!reg) {
    return {
      slopeCmPerDay: null,
      spanDays: roundTo(spanDays, 1),
      pointCount: valid.length,
      enoughData: false,
      label: 'Tidak dapat dihitung',
    };
  }

  const slope = roundTo(reg.slope, 2);
  const dirText =
    slope > 0.1
      ? 'muka air makin dalam (turun)'
      : slope < -0.1
        ? 'muka air makin dangkal (naik)'
        : 'relatif datar';

  return {
    slopeCmPerDay: slope,
    spanDays: roundTo(spanDays, 1),
    pointCount: valid.length,
    enoughData: true,
    label: `${slope >= 0 ? '+' : ''}${slope.toFixed(2)} cm/hari (${dirText})`,
  };
}

/**
 * Prediksi linear 3 hari + uji galat MAE terhadap data terbaru yang disisihkan (holdout 20%).
 */
export function computeForecastWithHoldout(
  items: TimedValue[],
  horizonDays: number[] = [1, 2, 3]
): ForecastValidationSummary {
  const valid = items
    .map((item) => ({ ms: toMs(item.recordedAt), y: item.value }))
    .filter(
      (p): p is { ms: number; y: number } =>
        !Number.isNaN(p.ms) && p.y !== null && Number.isFinite(p.y)
    )
    .sort((a, b) => a.ms - b.ms);

  if (valid.length < 2) {
    return {
      enoughForForecast: false,
      spanDays: 0,
      totalPoints: valid.length,
      trainCount: 0,
      holdoutCount: 0,
      slopeCmPerDay: null,
      intercept: null,
      maeCm: null,
      forecasts: [],
    };
  }

  const startMs = valid[0].ms;
  const lastMs = valid[valid.length - 1].ms;
  const spanDays = (lastMs - startMs) / DAY_MS;

  if (spanDays < 7 - SEVEN_DAY_EPS || valid.length < 4) {
    return {
      enoughForForecast: false,
      spanDays: spanDays < 7 - SEVEN_DAY_EPS ? floor1(spanDays) : roundTo(spanDays, 1),
      totalPoints: valid.length,
      trainCount: 0,
      holdoutCount: 0,
      slopeCmPerDay: null,
      intercept: null,
      maeCm: null,
      forecasts: [],
    };
  }

  const xs = valid.map((p) => (p.ms - startMs) / DAY_MS);
  const ys = valid.map((p) => p.y);
  const fullReg = fitLinearRegression(xs, ys);
  if (!fullReg) {
    return {
      enoughForForecast: false,
      spanDays: roundTo(spanDays, 1),
      totalPoints: valid.length,
      trainCount: 0,
      holdoutCount: 0,
      slopeCmPerDay: null,
      intercept: null,
      maeCm: null,
      forecasts: [],
    };
  }

  // Sisihkan 20% titik terakhir secara kronologis untuk hitung MAE
  const rawHoldout = Math.round(valid.length * 0.2);
  const holdoutCount = Math.max(1, Math.min(rawHoldout, valid.length - 2));
  const trainCount = valid.length - holdoutCount;

  const trainReg = fitLinearRegression(
    xs.slice(0, trainCount),
    ys.slice(0, trainCount)
  );

  let maeCm: number | null = null;
  if (trainReg && holdoutCount > 0) {
    let absSum = 0;
    for (let i = trainCount; i < valid.length; i++) {
      const pred = trainReg.intercept + trainReg.slope * xs[i];
      absSum += Math.abs(ys[i] - pred);
    }
    maeCm = roundTo(absSum / holdoutCount, 2);
  }

  const lastDayX = (lastMs - startMs) / DAY_MS;
  const forecasts = horizonDays.map((d) => ({
    dayOffset: d,
    predictedCm: roundTo(Math.max(0, fullReg.intercept + fullReg.slope * (lastDayX + d)), 1),
    dateIso: new Date(lastMs + d * DAY_MS).toISOString(),
  }));

  return {
    enoughForForecast: true,
    spanDays: roundTo(spanDays, 1),
    totalPoints: valid.length,
    trainCount,
    holdoutCount,
    slopeCmPerDay: roundTo(fullReg.slope, 2),
    intercept: fullReg.intercept,
    maeCm,
    forecasts,
  };
}

/**
 * Rumus kalibrasi gravimetri basis kering (umum untuk gambut; hasil dapat > 100%):
 * kadar air (% basis kering) = (berat basah - berat kering) / berat kering x 100
 */
export function computeGravimetricMoisturePct(
  wetWeightG: number,
  dryWeightG: number
): number | null {
  if (
    !Number.isFinite(wetWeightG) ||
    !Number.isFinite(dryWeightG) ||
    dryWeightG <= 0 ||
    wetWeightG < dryWeightG
  ) {
    return null;
  }
  return roundTo(((wetWeightG - dryWeightG) / dryWeightG) * 100, 1);
}
