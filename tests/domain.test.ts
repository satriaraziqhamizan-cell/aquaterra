import test from 'node:test';
import assert from 'node:assert/strict';
import { getWaterTableStatus } from '../src/lib/waterStatus.ts';
import {
  getAlertCategory,
  planEnvironmentalAlertTransition,
  planTechnicalAlertTransition,
} from '../src/lib/alerts.ts';
import {
  computeForecastWithHoldout,
  computeGravimetricMoisturePct,
  computeRainfall7d,
  computeWaterTableTrend,
} from '../src/lib/analytics.ts';
import {
  calculatePfvi,
  classifyPfvi,
  computePfviRainfallFactor,
  computePfviWaterTableFactor,
} from '../src/lib/pfvi.ts';
import { resolveSqlPort, resolveSqlSsl } from '../src/db/connectionConfig.ts';

const DAY_MS = 24 * 3600 * 1000;

test('status muka air PP No. 57 Tahun 2016: 39.9, 40, 40.1, null/NaN', () => {
  assert.equal(getWaterTableStatus(39.9), 'Dalam batas');
  assert.equal(getWaterTableStatus(40), 'Dalam batas');
  assert.equal(getWaterTableStatus(40.1), 'Melewati batas');
  assert.equal(getWaterTableStatus(null), 'Tidak dapat dihitung');
  assert.equal(getWaterTableStatus(undefined), 'Tidak dapat dihitung');
  assert.equal(getWaterTableStatus(Number.NaN), 'Tidak dapat dihitung');
});

test('kategori peringatan dipisahkan lingkungan vs teknis', () => {
  assert.equal(getAlertCategory('melewati_batas'), 'lingkungan');
  assert.equal(getAlertCategory('sensor_rusak'), 'teknis');
  assert.equal(getAlertCategory('offline'), 'teknis');
});

test('transisi peringatan lingkungan tanpa duplikat dan tidak tertutup saat null', () => {
  assert.equal(planEnvironmentalAlertTransition(false, 'Melewati batas'), 'create');
  assert.equal(planEnvironmentalAlertTransition(true, 'Melewati batas'), 'none');
  assert.equal(planEnvironmentalAlertTransition(true, 'Tidak dapat dihitung'), 'none');
  assert.equal(planEnvironmentalAlertTransition(false, 'Tidak dapat dihitung'), 'none');
  assert.equal(planEnvironmentalAlertTransition(true, 'Dalam batas'), 'resolve');
  assert.equal(planEnvironmentalAlertTransition(false, 'Dalam batas'), 'none');
});

test('transisi peringatan teknis (sensor rusak / offline) tanpa duplikat', () => {
  assert.equal(planTechnicalAlertTransition(false, true), 'create');
  assert.equal(planTechnicalAlertTransition(true, true), 'update');
  assert.equal(planTechnicalAlertTransition(true, false), 'resolve');
  assert.equal(planTechnicalAlertTransition(false, false), 'none');
});

test('hujan 7 hari menyertakan cakupan hari valid dan tidak menjadi 0 saat kosong', () => {
  const now = Date.parse('2026-12-29T06:00:00Z');
  const partial = computeRainfall7d(
    [
      { recordedAt: new Date(now - 1 * DAY_MS), value: 4.5 },
      { recordedAt: new Date(now - 1 * DAY_MS + 3600_000), value: 1.5 },
      { recordedAt: new Date(now - 3 * DAY_MS), value: 9.0 },
      { recordedAt: new Date(now - 2 * DAY_MS), value: null },
    ],
    now
  );
  assert.equal(partial.totalMm, 15.0);
  assert.equal(partial.coveredDays, 2);
  assert.equal(partial.label, 'data 2 dari 7 hari');

  const empty = computeRainfall7d([{ recordedAt: new Date(now), value: null }], now);
  assert.equal(empty.totalMm, null);
  assert.equal(empty.coveredDays, 0);
  assert.equal(empty.label, 'data 0 dari 7 hari');
});

test('tren muka air hanya tampil jika riwayat >= 7 hari dan memakai semua titik (OLS)', () => {
  const now = Date.parse('2026-12-29T06:00:00Z');
  const shortSpan = computeWaterTableTrend([
    { recordedAt: new Date(now - 6 * DAY_MS), value: 20 },
    { recordedAt: new Date(now), value: 35 },
  ]);
  assert.equal(shortSpan.enoughData, false);
  assert.equal(shortSpan.slopeCmPerDay, null);

  // Titik awal dan akhir sama (20 cm), namun titik tengah membuat kemiringan OLS positif
  const fullSpan = computeWaterTableTrend([
    { recordedAt: new Date(now - 10 * DAY_MS), value: 20 },
    { recordedAt: new Date(now - 9 * DAY_MS), value: 20 },
    { recordedAt: new Date(now - 2 * DAY_MS), value: 42 },
    { recordedAt: new Date(now - 1 * DAY_MS), value: 42 },
    { recordedAt: new Date(now), value: 20 },
  ]);
  assert.equal(fullSpan.enoughData, true);
  assert.ok(fullSpan.slopeCmPerDay !== null && fullSpan.slopeCmPerDay > 0);
});

test('prediksi linear menghitung MAE dari data holdout 20% terakhir', () => {
  const now = Date.parse('2026-12-29T06:00:00Z');
  const linearSeries = Array.from({ length: 10 }, (_, i) => ({
    recordedAt: new Date(now - (9 - i) * DAY_MS),
    value: 20 + i * 2,
  }));
  const fc = computeForecastWithHoldout(linearSeries);
  assert.equal(fc.enoughForForecast, true);
  assert.equal(fc.totalPoints, 10);
  assert.equal(fc.trainCount, 8);
  assert.equal(fc.holdoutCount, 2);
  assert.equal(fc.maeCm, 0);
  assert.equal(fc.forecasts[0]?.predictedCm, 40);
});

test('kalibrasi gravimetri basis kering gambut mendukung nilai > 100%', () => {
  assert.equal(computeGravimetricMoisturePct(162, 45), 260);
  assert.equal(computeGravimetricMoisturePct(180, 40), 350);
  assert.equal(computeGravimetricMoisturePct(40, 45), null);
  assert.equal(computeGravimetricMoisturePct(100, 0), null);
});

test('PFVI Eq. (3) hujan: ambang 5.1 mm hari pertama vs lanjutan', () => {
  assert.deepEqual(computePfviRainfallFactor(5.0, 0), { rf: 0, isFirstRainyDay: false });
  assert.deepEqual(computePfviRainfallFactor(10.1, 0), { rf: 5.0, isFirstRainyDay: true });
  assert.deepEqual(computePfviRainfallFactor(10.1, 6.0), { rf: 10.1, isFirstRainyDay: false });
});

test('PFVI Eq. (4) WTF dan klasifikasi bahaya jurnal Taufik dkk. (2023)', () => {
  assert.ok(Math.abs(computePfviWaterTableFactor(1) - 5.67) < 1e-9);
  assert.ok(Math.abs(computePfviWaterTableFactor(0) - (5.67 - 34.8)) < 1e-9);
  assert.equal(classifyPfvi(0), 'Low');
  assert.equal(classifyPfvi(75), 'Low');
  assert.equal(classifyPfvi(76), 'Moderate');
  assert.equal(classifyPfvi(150), 'Moderate');
  assert.equal(classifyPfvi(151), 'High');
  assert.equal(classifyPfvi(225), 'High');
  assert.equal(classifyPfvi(226), 'Extreme');
  assert.equal(classifyPfvi(300), 'Extreme');
});

test('PFVI calculatePfvi menghitung Eq. (1)-(4) dan menolak input tidak lengkap', () => {
  const missing = calculatePfvi({
    prevPfvi: 0,
    maxAirTempC: null,
    annualRainfallMm: 2500,
    dailyRainfallMm: 0,
    prevDailyRainfallMm: 0,
    normalizedMoistureTheta: 0.5,
  });
  assert.equal(missing.valid, false);
  assert.equal(missing.hazardLabelId, 'Tidak dapat dihitung');

  const ok = calculatePfvi({
    prevPfvi: 120,
    maxAirTempC: 33,
    annualRainfallMm: 2500,
    dailyRainfallMm: 0,
    prevDailyRainfallMm: 0,
    normalizedMoistureTheta: 0.5,
  });
  assert.equal(ok.valid, true);
  if (ok.valid) {
    assert.equal(ok.rf, 0);
    assert.equal(ok.wtf, -11.73);
    assert.ok(ok.df > 0);
    assert.ok(ok.pfvi > 120 && ok.pfvi <= 300);
  }
});

test('batas tepat 7 hari (toleransi float) dan label belum cukup tidak pernah "7.0 dari 7 hari"', () => {
  const now = Date.parse('2026-12-29T06:00:00Z');

  // Kasus tepat 7 hari dengan selisih presisi floating-point sangat kecil
  const exact7dWithDrift = computeWaterTableTrend([
    { recordedAt: new Date(now - 7 * DAY_MS + 10), value: 20 },
    { recordedAt: new Date(now - 3 * DAY_MS), value: 24 },
    { recordedAt: new Date(now), value: 27 },
  ]);
  assert.equal(exact7dWithDrift.enoughData, true);
  assert.equal(exact7dWithDrift.spanDays, 7);

  // Kasus 6.96 hari: tetap belum cukup, tetapi spanDays harus dibulatkan ke bawah (6.9), bukan 7.0
  const almost7d = computeWaterTableTrend([
    { recordedAt: new Date(now - 6.96 * DAY_MS), value: 20 },
    { recordedAt: new Date(now - 3 * DAY_MS), value: 22 },
    { recordedAt: new Date(now), value: 25 },
  ]);
  assert.equal(almost7d.enoughData, false);
  assert.equal(almost7d.spanDays, 6.9);
  assert.ok(!almost7d.label.includes('7.0 dari 7 hari'));
  assert.ok(!almost7d.label.includes('7 dari 7 hari'));

  const forecastAlmost7d = computeForecastWithHoldout([
    { recordedAt: new Date(now - 6.96 * DAY_MS), value: 20 },
    { recordedAt: new Date(now - 4 * DAY_MS), value: 22 },
    { recordedAt: new Date(now - 2 * DAY_MS), value: 24 },
    { recordedAt: new Date(now), value: 26 },
  ]);
  assert.equal(forecastAlmost7d.enoughForForecast, false);
  assert.equal(forecastAlmost7d.spanDays, 6.9);

  // Demo 7d dengan 28 titik harus selalu dianggap >= 7 hari (enoughData: true)
  const demo7dSeries = Array.from({ length: 28 }, (_, idx) => {
    const i = 27 - idx;
    return {
      recordedAt: new Date(now - (i / 27) * 7 * DAY_MS),
      value: 20 + idx * 0.2,
    };
  });
  const demoTrend = computeWaterTableTrend(demo7dSeries);
  assert.equal(demoTrend.enoughData, true);
});

test('konfigurasi port dan SSL PostgreSQL (verifikasi sertifikat ketat)', () => {
  assert.equal(resolveSqlPort(undefined), 5432);
  assert.equal(resolveSqlPort(''), 5432);
  assert.equal(resolveSqlPort(' 5432 '), 5432);
  assert.equal(resolveSqlPort('6543'), 6543);
  assert.throws(() => resolveSqlPort('abc'));
  assert.throws(() => resolveSqlPort('0'));
  assert.throws(() => resolveSqlPort('70000'));

  assert.equal(resolveSqlSsl(undefined, undefined), false);
  assert.equal(resolveSqlSsl('false', 'ignored-ca'), false);
  assert.deepEqual(resolveSqlSsl('true', undefined), { rejectUnauthorized: true });
  assert.deepEqual(resolveSqlSsl('TRUE', '  '), { rejectUnauthorized: true });
  assert.deepEqual(
    resolveSqlSsl('true', '-----BEGIN CERTIFICATE-----\\nABC\\n-----END CERTIFICATE-----'),
    {
      rejectUnauthorized: true,
      ca: '-----BEGIN CERTIFICATE-----\nABC\n-----END CERTIFICATE-----',
    }
  );
  assert.throws(() => resolveSqlSsl('yes', undefined));
});

