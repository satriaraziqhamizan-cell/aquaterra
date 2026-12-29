import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  alerts,
  devices,
  fieldVerifications,
  moistureCalibrations,
  readings,
  users,
  type DbDevice,
} from './schema.ts';
import {
  WATER_TABLE_LIMIT_CM,
  WATER_TABLE_REFERENCES,
  getWaterTableStatus,
} from '../lib/waterStatus.ts';
import {
  getAlertCategory,
  planEnvironmentalAlertTransition,
  planTechnicalAlertTransition,
} from '../lib/alerts.ts';
import {
  computeRainfall7d,
  computeWaterTableTrend,
} from '../lib/analytics.ts';

export function isDeviceOnline(device: Pick<DbDevice, 'lastSeenAt' | 'intervalSeconds'>): boolean {
  if (!device.lastSeenAt) return false;
  const elapsedMs = Date.now() - new Date(device.lastSeenAt).getTime();
  const maxOfflineMs = device.intervalSeconds * 3 * 1000;
  return elapsedMs <= maxOfflineMs;
}

export function sanitizeDevice(device: DbDevice) {
  return {
    id: device.id,
    deviceId: device.deviceId,
    name: device.name,
    village: device.village,
    latitude: device.latitude,
    longitude: device.longitude,
    intervalSeconds: device.intervalSeconds,
    active: device.active,
    lastSeenAt: device.lastSeenAt ? device.lastSeenAt.toISOString() : null,
    online: isDeviceOnline(device),
    createdAt: device.createdAt.toISOString(),
  };
}

export async function listDevicesWithStatus() {
  try {
    const rows = await db
      .select()
      .from(devices)
      .orderBy(devices.deviceId);
    return rows.map(sanitizeDevice);
  } catch (error) {
    console.error('Failed to list devices:', error);
    throw new Error('Gagal memuat daftar perangkat.', { cause: error });
  }
}

export async function getLatestReadingsPerDevice() {
  try {
    const deviceRows = await db.select().from(devices).orderBy(devices.deviceId);
    const nowMs = Date.now();
    const sevenDaysAgo = new Date(nowMs - 7 * 24 * 3600 * 1000);
    const thirtyDaysAgo = new Date(nowMs - 30 * 24 * 3600 * 1000);

    const results = await Promise.all(
      deviceRows.map(async (dev) => {
        const latestRows = await db
          .select()
          .from(readings)
          .where(eq(readings.deviceId, dev.deviceId))
          .orderBy(desc(readings.recordedAt))
          .limit(1);

        const latest = latestRows[0] ?? null;

        // Data curah hujan 7 hari terakhir beserta cakupan hari valid (mis. "data 2 dari 7 hari")
        const rainRows = await db
          .select({
            recordedAt: readings.recordedAt,
            rainfall: readings.rainfall,
          })
          .from(readings)
          .where(
            and(
              eq(readings.deviceId, dev.deviceId),
              gte(readings.recordedAt, sevenDaysAgo)
            )
          );

        const rainSummary = computeRainfall7d(
          rainRows.map((r) => ({ recordedAt: r.recordedAt, value: r.rainfall })),
          nowMs
        );

        // Tren muka air berbasis regresi linear dari SELURUH titik valid 30 hari terakhir
        // Hanya ditampilkan jika rentang riwayat >= 7 hari (sebagai informasi, tanpa peringatan)
        const trendRows = await db
          .select({
            recordedAt: readings.recordedAt,
            waterTableDepth: readings.waterTableDepth,
          })
          .from(readings)
          .where(
            and(
              eq(readings.deviceId, dev.deviceId),
              gte(readings.recordedAt, thirtyDaysAgo)
            )
          )
          .orderBy(readings.recordedAt);

        const trendSummary = computeWaterTableTrend(
          trendRows.map((r) => ({
            recordedAt: r.recordedAt,
            value: r.waterTableDepth,
          }))
        );

        const waterTableStatus = getWaterTableStatus(
          latest?.waterTableDepth ?? null
        );

        return {
          ...sanitizeDevice(dev),
          latestReading: latest
            ? {
                id: latest.id,
                messageId: latest.messageId,
                recordedAt: latest.recordedAt.toISOString(),
                receivedAt: latest.receivedAt.toISOString(),
                soilMoisture: latest.soilMoisture,
                soilMoistureAdc: latest.soilMoistureAdc,
                waterTableDepth: latest.waterTableDepth,
                soilTemperature: latest.soilTemperature,
                rainfall: latest.rainfall,
                isSimulated: latest.isSimulated,
              }
            : null,
          rainfall7d: rainSummary.totalMm,
          rainfall7dDays: rainSummary.coveredDays,
          rainfall7dLabel: rainSummary.label,
          waterTrendCmPerDay: trendSummary.slopeCmPerDay,
          waterTrendSpanDays: trendSummary.spanDays,
          waterTrendLabel: trendSummary.label,
          waterTableStatus,
        };
      })
    );

    return results;
  } catch (error) {
    console.error('Failed to fetch latest device readings:', error);
    throw new Error('Gagal memuat data terbaru perangkat.', { cause: error });
  }
}

export async function getReadingsByRange(params: {
  deviceId?: string;
  range: '24h' | '7d' | '30d';
}) {
  try {
    const hours =
      params.range === '24h' ? 24 : params.range === '7d' ? 24 * 7 : 24 * 30;
    const since = new Date(Date.now() - hours * 3600 * 1000);

    const conditions = [gte(readings.recordedAt, since)];
    if (params.deviceId) {
      conditions.push(eq(readings.deviceId, params.deviceId));
    }

    const rows = await db
      .select({
        id: readings.id,
        messageId: readings.messageId,
        deviceId: readings.deviceId,
        recordedAt: readings.recordedAt,
        receivedAt: readings.receivedAt,
        soilMoisture: readings.soilMoisture,
        soilMoistureAdc: readings.soilMoistureAdc,
        waterTableDepth: readings.waterTableDepth,
        soilTemperature: readings.soilTemperature,
        rainfall: readings.rainfall,
        isSimulated: readings.isSimulated,
      })
      .from(readings)
      .where(and(...conditions))
      .orderBy(desc(readings.recordedAt))
      .limit(2000);

    return rows.map((r) => ({
      ...r,
      recordedAt: r.recordedAt.toISOString(),
      receivedAt: r.receivedAt.toISOString(),
    }));
  } catch (error) {
    console.error('Failed to fetch readings history:', error);
    throw new Error('Gagal memuat riwayat sensor.', { cause: error });
  }
}

/**
 * Data harian tiap perangkat (hari kalender WIB): median muka air dan jumlah hujan.
 * Diringkas di database supaya bacaan per beberapa menit tidak perlu dikirim ke peramban.
 */
export async function getDailyHydrology(days: number) {
  try {
    const hasil = await db.execute<{
      device_id: string;
      tanggal: string;
      muka_air: number | null;
      hujan: number | null;
    }>(sql`
      SELECT
        ${readings.deviceId} AS device_id,
        to_char(${readings.recordedAt} AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS tanggal,
        percentile_cont(0.5) WITHIN GROUP (ORDER BY ${readings.waterTableDepth}) AS muka_air,
        sum(${readings.rainfall}) AS hujan
      FROM ${readings}
      WHERE ${readings.recordedAt} >= now() - make_interval(days => ${days})
      GROUP BY 1, 2
      ORDER BY 1, 2
    `);
    return hasil.rows.map((r) => ({
      deviceId: r.device_id,
      tanggal: r.tanggal,
      mukaAir: r.muka_air === null ? null : Number(r.muka_air),
      hujan: r.hujan === null ? null : Number(r.hujan),
    }));
  } catch (error) {
    console.error('Failed to fetch daily hydrology:', error);
    throw new Error('Gagal memuat data harian muka air.', { cause: error });
  }
}

export async function reconcileReadingAlerts(params: {
  deviceId: string;
  readingId: number;
  waterTableDepth: number | null;
  nullSensors: string[];
  isSimulated: boolean;
}): Promise<void> {
  const simSuffix = params.isSimulated ? ' [SIMULASI]' : '';

  const openAlerts = await db
    .select()
    .from(alerts)
    .where(and(eq(alerts.deviceId, params.deviceId), eq(alerts.acknowledged, false)));

  // 1) Peringatan lingkungan: hanya dari batas 40 cm (PP No. 57 Tahun 2016)
  const openEnv = openAlerts.filter((a) => a.level === 'melewati_batas');
  const nextStatus = getWaterTableStatus(params.waterTableDepth);
  const envAction = planEnvironmentalAlertTransition(openEnv.length > 0, nextStatus);

  if (envAction === 'create' && params.waterTableDepth !== null) {
    await db.insert(alerts).values({
      deviceId: params.deviceId,
      readingId: params.readingId,
      level: 'melewati_batas',
      title: `Muka air melewati batas ${WATER_TABLE_LIMIT_CM} cm di ${params.deviceId}`,
      message: `Kedalaman muka air ${params.waterTableDepth.toFixed(1)} cm di bawah permukaan (batas ${WATER_TABLE_REFERENCES.regulationTitle}: ${WATER_TABLE_LIMIT_CM} cm)${simSuffix}.`,
      acknowledged: false,
    });
  } else if (envAction === 'resolve') {
    await db
      .update(alerts)
      .set({ acknowledged: true })
      .where(
        and(
          eq(alerts.deviceId, params.deviceId),
          eq(alerts.level, 'melewati_batas'),
          eq(alerts.acknowledged, false)
        )
      );
  }

  // 2) Peringatan teknis: sensor rusak (null), tanpa duplikat
  const openSensor = openAlerts.filter((a) => a.level === 'sensor_rusak');
  const hasNullSensor = params.nullSensors.length > 0;
  const sensorAction = planTechnicalAlertTransition(
    openSensor.length > 0,
    hasNullSensor
  );

  if (sensorAction === 'create') {
    await db.insert(alerts).values({
      deviceId: params.deviceId,
      readingId: params.readingId,
      level: 'sensor_rusak',
      title: `Sensor bernilai kosong (null) di ${params.deviceId}`,
      message: `Parameter ${params.nullSensors.join(', ')} mengirim null. Perlu pengecekan fisik perangkat${simSuffix}.`,
      acknowledged: false,
    });
  } else if (sensorAction === 'update' && openSensor[0]) {
    const nextMessage = `Parameter ${params.nullSensors.join(', ')} mengirim null. Perlu pengecekan fisik perangkat${simSuffix}.`;
    if (openSensor[0].message !== nextMessage) {
      await db
        .update(alerts)
        .set({ message: nextMessage, readingId: params.readingId })
        .where(eq(alerts.id, openSensor[0].id));
    }
  } else if (sensorAction === 'resolve') {
    await db
      .update(alerts)
      .set({ acknowledged: true })
      .where(
        and(
          eq(alerts.deviceId, params.deviceId),
          eq(alerts.level, 'sensor_rusak'),
          eq(alerts.acknowledged, false)
        )
      );
  }

  // 3) Peringatan teknis: jika sebelumnya offline, tandai selesai karena data baru masuk
  const hasOpenOffline = openAlerts.some((a) => a.level === 'offline');
  if (hasOpenOffline) {
    await db
      .update(alerts)
      .set({ acknowledged: true })
      .where(
        and(
          eq(alerts.deviceId, params.deviceId),
          eq(alerts.level, 'offline'),
          eq(alerts.acknowledged, false)
        )
      );
  }
}

export async function syncOfflineAlerts(): Promise<void> {
  try {
    const [deviceRows, openOfflineRows] = await Promise.all([
      db.select().from(devices).where(eq(devices.active, true)),
      db
        .select()
        .from(alerts)
        .where(and(eq(alerts.level, 'offline'), eq(alerts.acknowledged, false))),
    ]);

    const openByDevice = new Set(openOfflineRows.map((a) => a.deviceId));

    for (const dev of deviceRows) {
      // Perangkat baru yang belum pernah mengirim data tidak memicu peringatan offline palsu
      if (!dev.lastSeenAt) continue;

      const online = isDeviceOnline(dev);
      const hasOpen = openByDevice.has(dev.deviceId);
      const action = planTechnicalAlertTransition(hasOpen, !online);

      if (action === 'create') {
        const lastSeenStr = new Date(dev.lastSeenAt).toLocaleString('id-ID', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        });
        await db.insert(alerts).values({
          deviceId: dev.deviceId,
          level: 'offline',
          title: `Perangkat ${dev.deviceId} offline`,
          message: `Tidak ada kiriman data melebihi 3× interval (${dev.intervalSeconds} detik). Terakhir terlihat: ${lastSeenStr}.`,
          acknowledged: false,
        });
      } else if (action === 'resolve') {
        await db
          .update(alerts)
          .set({ acknowledged: true })
          .where(
            and(
              eq(alerts.deviceId, dev.deviceId),
              eq(alerts.level, 'offline'),
              eq(alerts.acknowledged, false)
            )
          );
      }
    }
  } catch (error) {
    console.error('Failed to sync offline alerts:', error);
  }
}

export async function listRecentAlerts(limit = 50) {
  try {
    const rows = await db
      .select()
      .from(alerts)
      .orderBy(desc(alerts.createdAt))
      .limit(limit);
    return rows.map((a) => ({
      ...a,
      category: getAlertCategory(a.level),
      resolved: a.acknowledged,
      createdAt: a.createdAt.toISOString(),
    }));
  } catch (error) {
    console.error('Failed to fetch alerts:', error);
    throw new Error('Gagal memuat daftar peringatan.', { cause: error });
  }
}

export async function listVerifications(deviceId?: string) {
  try {
    const base = db
      .select({
        id: fieldVerifications.id,
        deviceId: fieldVerifications.deviceId,
        observedAt: fieldVerifications.observedAt,
        latitude: fieldVerifications.latitude,
        longitude: fieldVerifications.longitude,
        photoUrl: fieldVerifications.photoUrl,
        condition: fieldVerifications.condition,
        notes: fieldVerifications.notes,
        actionTaken: fieldVerifications.actionTaken,
        createdAt: fieldVerifications.createdAt,
        authorEmail: users.email,
        authorName: users.displayName,
      })
      .from(fieldVerifications)
      .innerJoin(users, eq(fieldVerifications.userId, users.id));

    const rows = deviceId
      ? await base
          .where(eq(fieldVerifications.deviceId, deviceId))
          .orderBy(desc(fieldVerifications.observedAt))
          .limit(200)
      : await base.orderBy(desc(fieldVerifications.observedAt)).limit(200);

    return rows.map((r) => ({
      ...r,
      observedAt: r.observedAt.toISOString(),
      createdAt: r.createdAt.toISOString(),
    }));
  } catch (error) {
    console.error('Failed to fetch field verifications:', error);
    throw new Error('Gagal memuat catatan verifikasi lapangan.', { cause: error });
  }
}

export async function listMoistureCalibrations(deviceId?: string) {
  try {
    const base = db
      .select({
        id: moistureCalibrations.id,
        deviceId: moistureCalibrations.deviceId,
        sampledAt: moistureCalibrations.sampledAt,
        adcRaw: moistureCalibrations.adcRaw,
        wetWeightG: moistureCalibrations.wetWeightG,
        dryWeightG: moistureCalibrations.dryWeightG,
        gravimetricPct: moistureCalibrations.gravimetricPct,
        notes: moistureCalibrations.notes,
        createdAt: moistureCalibrations.createdAt,
        authorEmail: users.email,
        authorName: users.displayName,
      })
      .from(moistureCalibrations)
      .innerJoin(users, eq(moistureCalibrations.userId, users.id));

    const rows = deviceId
      ? await base
          .where(eq(moistureCalibrations.deviceId, deviceId))
          .orderBy(desc(moistureCalibrations.sampledAt))
          .limit(200)
      : await base.orderBy(desc(moistureCalibrations.sampledAt)).limit(200);

    return rows.map((r) => ({
      ...r,
      sampledAt: r.sampledAt.toISOString(),
      createdAt: r.createdAt.toISOString(),
    }));
  } catch (error) {
    console.error('Failed to fetch moisture calibrations:', error);
    throw new Error('Gagal memuat titik kalibrasi kelembapan.', { cause: error });
  }
}
