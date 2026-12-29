import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import {
  devices,
  fieldVerifications,
  moistureCalibrations,
  readings,
  users,
} from './src/db/schema.ts';
import {
  getDailyHydrology,
  getLatestReadingsPerDevice,
  getReadingsByRange,
  listDevicesWithStatus,
  listMoistureCalibrations,
  listRecentAlerts,
  listVerifications,
  reconcileReadingAlerts,
  sanitizeDevice,
  syncOfflineAlerts,
} from './src/db/queries.ts';
import { computeGravimetricMoisturePct } from './src/lib/analytics.ts';
import {
  generateDeviceKey,
  hashDeviceKey,
  verifyDeviceKey,
} from './src/lib/security.ts';
import {
  requireAuth,
  requireRole,
  type AuthRequest,
} from './src/middleware/auth.ts';

const app = express();
const PORT = Number(process.env['PORT'] ?? 3000);
const isProd = process.env['NODE_ENV'] === 'production';

// Cloud Run / reverse proxy
app.set('trust proxy', 1);
app.use(express.json({ limit: '100kb' }));

// Rate limit khusus endpoint pengiriman sensor ESP32
const readingsLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Terlalu banyak kiriman data dalam waktu singkat. Coba lagi sebentar lagi.',
  },
});

// Rate limit umum untuk endpoint API
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 180,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Batas permintaan API tercapai.' },
});

const readingPayloadSchema = z.object({
  message_id: z.string().trim().min(1).max(128),
  device_id: z.string().trim().min(1).max(64),
  timestamp: z.string().refine((v) => !Number.isNaN(Date.parse(v)), {
    message: 'Format timestamp harus ISO 8601 yang valid.',
  }),
  // Indeks relatif (%) belum dikalibrasi untuk gambut, atau nilai basis kering yang bisa > 100%
  soil_moisture: z.number().min(0).max(2000).nullable(),
  soil_moisture_adc: z.number().int().min(0).max(4095).nullable().optional().default(null),
  water_table_depth: z.number().min(-50).max(300).nullable(),
  soil_temperature: z.number().min(-10).max(70).nullable(),
  rainfall: z.number().min(0).max(500).nullable(),
  is_simulated: z.boolean().optional().default(false),
});

const createCalibrationSchema = z
  .object({
    device_id: z.string().trim().min(1).max(64),
    sampled_at: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), 'Waktu pengambilan sampel tidak valid.')
      .optional(),
    adc_raw: z.number().int().min(0).max(4095),
    wet_weight_g: z.number().positive('Berat basah harus lebih dari 0 gram.').max(100000),
    dry_weight_g: z.number().positive('Berat kering harus lebih dari 0 gram.').max(100000),
    notes: z.string().trim().max(500).nullable().optional(),
  })
  .refine((data) => data.wet_weight_g >= data.dry_weight_g, {
    message: 'Berat basah tidak boleh lebih kecil dari berat kering.',
    path: ['wet_weight_g'],
  });

const createDeviceSchema = z.object({
  device_id: z
    .string()
    .trim()
    .min(3)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, 'Gunakan huruf, angka, tanda hubung, atau garis bawah.'),
  name: z.string().trim().min(2).max(120),
  village: z.string().trim().min(2).max(120),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  interval_seconds: z.number().int().min(30).max(86400).default(300),
});

const updateDeviceSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  village: z.string().trim().min(2).max(120).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  interval_seconds: z.number().int().min(30).max(86400).optional(),
  active: z.boolean().optional(),
});

const updateUserSchema = z.object({
  role: z.enum(['admin', 'petugas', 'tamu']).optional(),
  status: z.enum(['menunggu', 'disetujui', 'ditolak']).optional(),
});

const safeHttpUrl = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'URL foto harus diawali http:// atau https://.' }
  );

const createVerificationSchema = z.object({
  device_id: z.string().trim().min(1).max(64),
  observed_at: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Waktu pengamatan tidak valid.')
    .optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  photo_url: safeHttpUrl.nullable().optional(),
  condition: z.enum(['normal', 'kering', 'basah', 'sensor_bermasalah']),
  notes: z.string().trim().min(2).max(1000),
  action_taken: z.string().trim().min(2).max(1000),
});

// -----------------------------------------------------------------------------
// Health Check (tanpa probe DB pada startup)
// -----------------------------------------------------------------------------
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'GAMBUT-SENTINEL',
    timestamp: new Date().toISOString(),
  });
});

// -----------------------------------------------------------------------------
// Endpoint ESP32: POST /api/readings (header X-Device-Key ter-hash scrypt)
// -----------------------------------------------------------------------------
app.post('/api/readings', readingsLimiter, async (req: Request, res: Response) => {
  const deviceKey = req.header('X-Device-Key')?.trim();
  if (!deviceKey) {
    res.status(401).json({ error: 'Header X-Device-Key wajib disertakan.' });
    return;
  }

  const parsed = readingPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Payload pembacaan tidak valid.',
      details: parsed.error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      })),
    });
    return;
  }

  const payload = parsed.data;

  try {
    const foundDevices = await db
      .select()
      .from(devices)
      .where(eq(devices.deviceId, payload.device_id))
      .limit(1);

    const device = foundDevices[0];
    if (!device || !device.active) {
      res.status(401).json({ error: 'Perangkat tidak ditemukan atau nonaktif.' });
      return;
    }

    if (!verifyDeviceKey(deviceKey, device.deviceKeyHash)) {
      res.status(401).json({ error: 'X-Device-Key tidak valid.' });
      return;
    }

    const recordedAt = new Date(payload.timestamp);

    // Abaikan message_id ganda (idempotent)
    const inserted = await db
      .insert(readings)
      .values({
        messageId: payload.message_id,
        deviceId: payload.device_id,
        recordedAt,
        soilMoisture: payload.soil_moisture,
        soilMoistureAdc: payload.soil_moisture_adc ?? null,
        waterTableDepth: payload.water_table_depth,
        soilTemperature: payload.soil_temperature,
        rainfall: payload.rainfall,
        isSimulated: payload.is_simulated,
      })
      .onConflictDoNothing({ target: readings.messageId })
      .returning();

    if (inserted.length === 0) {
      res.status(200).json({
        status: 'duplicate_ignored',
        message_id: payload.message_id,
      });
      return;
    }

    const row = inserted[0];

    // Perbarui waktu terlihat terakhir perangkat
    await db
      .update(devices)
      .set({ lastSeenAt: new Date() })
      .where(eq(devices.id, device.id));

    // Perbarui peringatan lingkungan (40 cm) & teknis (sensor rusak / pulih offline) tanpa duplikat
    const nullSensors: string[] = [];
    if (payload.soil_moisture === null) nullSensors.push('kelembapan tanah');
    if (payload.water_table_depth === null) nullSensors.push('muka air');
    if (payload.soil_temperature === null) nullSensors.push('suhu tanah');
    if (payload.rainfall === null) nullSensors.push('curah hujan');

    await reconcileReadingAlerts({
      deviceId: device.deviceId,
      readingId: row.id,
      waterTableDepth: payload.water_table_depth,
      nullSensors,
      isSimulated: payload.is_simulated,
    });

    res.status(201).json({
      status: 'accepted',
      id: row.id,
      message_id: row.messageId,
      device_id: row.deviceId,
      is_simulated: row.isSimulated,
    });
  } catch (error) {
    console.error('POST /api/readings error:', error);
    res.status(500).json({ error: 'Gagal menyimpan pembacaan sensor.' });
  }
});

// -----------------------------------------------------------------------------
// API Autentikasi & Profil Pengguna
// -----------------------------------------------------------------------------
app.get('/api/me', apiLimiter, requireAuth, (req: AuthRequest, res: Response) => {
  const u = req.appUser!;
  res.json({
    id: u.id,
    email: u.email,
    displayName: u.displayName,
    role: u.role,
    status: u.status,
    createdAt: u.createdAt.toISOString(),
  });
});

// -----------------------------------------------------------------------------
// API Baca (untuk pengguna login yang disetujui: admin, petugas, tamu)
// -----------------------------------------------------------------------------
app.get(
  '/api/devices',
  apiLimiter,
  requireAuth,
  requireRole(['admin', 'petugas', 'tamu']),
  async (_req: AuthRequest, res: Response) => {
    try {
      await syncOfflineAlerts();
      const list = await listDevicesWithStatus();
      res.json({ devices: list });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Gagal memuat perangkat.',
      });
    }
  }
);

app.get(
  '/api/devices/latest',
  apiLimiter,
  requireAuth,
  requireRole(['admin', 'petugas', 'tamu']),
  async (_req: AuthRequest, res: Response) => {
    try {
      await syncOfflineAlerts();
      const list = await getLatestReadingsPerDevice();
      res.json({ devices: list });
    } catch (error) {
      res.status(500).json({
        error:
          error instanceof Error ? error.message : 'Gagal memuat data terbaru.',
      });
    }
  }
);

app.get(
  '/api/readings',
  apiLimiter,
  requireAuth,
  requireRole(['admin', 'petugas', 'tamu']),
  async (req: AuthRequest, res: Response) => {
    try {
      const deviceIdRaw =
        typeof req.query['device_id'] === 'string'
          ? req.query['device_id'].trim()
          : undefined;
      const rangeRaw =
        typeof req.query['range'] === 'string' ? req.query['range'] : '24h';
      const range: '24h' | '7d' | '30d' =
        rangeRaw === '7d' || rangeRaw === '30d' ? rangeRaw : '24h';

      const rows = await getReadingsByRange({
        deviceId: deviceIdRaw || undefined,
        range,
      });
      res.json({ range, device_id: deviceIdRaw ?? null, readings: rows });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Gagal memuat riwayat.',
      });
    }
  }
);

// Data harian 60 hari untuk Sisa Hari Aman, kebutuhan air, dan uji sekat
app.get(
  '/api/hydrology/daily',
  apiLimiter,
  requireAuth,
  requireRole(['admin', 'petugas', 'tamu']),
  async (_req: AuthRequest, res: Response) => {
    try {
      res.json({ days: 60, daily: await getDailyHydrology(60) });
    } catch (error) {
      res.status(500).json({
        error:
          error instanceof Error ? error.message : 'Gagal memuat data harian.',
      });
    }
  }
);

app.get(
  '/api/alerts',
  apiLimiter,
  requireAuth,
  requireRole(['admin', 'petugas', 'tamu']),
  async (_req: AuthRequest, res: Response) => {
    try {
      await syncOfflineAlerts();
      const rows = await listRecentAlerts(50);
      res.json({ alerts: rows });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Gagal memuat peringatan.',
      });
    }
  }
);

// -----------------------------------------------------------------------------
// API Verifikasi Lapangan (baca: semua disetujui; tulis: admin & petugas)
// -----------------------------------------------------------------------------
app.get(
  '/api/verifications',
  apiLimiter,
  requireAuth,
  requireRole(['admin', 'petugas', 'tamu']),
  async (req: AuthRequest, res: Response) => {
    try {
      const deviceId =
        typeof req.query['device_id'] === 'string'
          ? req.query['device_id'].trim()
          : undefined;
      const rows = await listVerifications(deviceId || undefined);
      res.json({ verifications: rows });
    } catch (error) {
      res.status(500).json({
        error:
          error instanceof Error
            ? error.message
            : 'Gagal memuat verifikasi lapangan.',
      });
    }
  }
);

app.post(
  '/api/verifications',
  apiLimiter,
  requireAuth,
  requireRole(['admin', 'petugas']),
  async (req: AuthRequest, res: Response) => {
    const parsed = createVerificationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Data verifikasi tidak valid.',
        details: parsed.error.issues,
      });
      return;
    }

    try {
      const p = parsed.data;
      const dev = await db
        .select({ deviceId: devices.deviceId })
        .from(devices)
        .where(eq(devices.deviceId, p.device_id))
        .limit(1);

      if (!dev[0]) {
        res.status(404).json({ error: 'Perangkat tidak ditemukan.' });
        return;
      }

      const inserted = await db
        .insert(fieldVerifications)
        .values({
          deviceId: p.device_id,
          userId: req.appUser!.id,
          observedAt: p.observed_at ? new Date(p.observed_at) : new Date(),
          latitude: p.latitude ?? null,
          longitude: p.longitude ?? null,
          photoUrl: p.photo_url || null,
          condition: p.condition,
          notes: p.notes,
          actionTaken: p.action_taken,
        })
        .returning();

      res.status(201).json({ verification: inserted[0] });
    } catch (error) {
      console.error('POST /api/verifications error:', error);
      res.status(500).json({ error: 'Gagal menyimpan verifikasi lapangan.' });
    }
  }
);

// -----------------------------------------------------------------------------
// API Kalibrasi Gravimetri Kelembapan Tanah (basis kering; dapat > 100%)
// -----------------------------------------------------------------------------
app.get(
  '/api/calibrations',
  apiLimiter,
  requireAuth,
  requireRole(['admin', 'petugas', 'tamu']),
  async (req: AuthRequest, res: Response) => {
    try {
      const deviceId =
        typeof req.query['device_id'] === 'string'
          ? req.query['device_id'].trim()
          : undefined;
      const rows = await listMoistureCalibrations(deviceId || undefined);
      res.json({ calibrations: rows });
    } catch (error) {
      res.status(500).json({
        error:
          error instanceof Error
            ? error.message
            : 'Gagal memuat titik kalibrasi kelembapan.',
      });
    }
  }
);

app.post(
  '/api/calibrations',
  apiLimiter,
  requireAuth,
  requireRole(['admin', 'petugas']),
  async (req: AuthRequest, res: Response) => {
    const parsed = createCalibrationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Data titik kalibrasi tidak valid.',
        details: parsed.error.issues,
      });
      return;
    }

    try {
      const p = parsed.data;
      const dev = await db
        .select({ deviceId: devices.deviceId })
        .from(devices)
        .where(eq(devices.deviceId, p.device_id))
        .limit(1);

      if (!dev[0]) {
        res.status(404).json({ error: 'Perangkat tidak ditemukan.' });
        return;
      }

      const gravimetricPct = computeGravimetricMoisturePct(
        p.wet_weight_g,
        p.dry_weight_g
      );
      if (gravimetricPct === null) {
        res.status(400).json({
          error: 'Berat basah dan berat kering tidak valid untuk rumus gravimetri.',
        });
        return;
      }

      const inserted = await db
        .insert(moistureCalibrations)
        .values({
          deviceId: p.device_id,
          userId: req.appUser!.id,
          sampledAt: p.sampled_at ? new Date(p.sampled_at) : new Date(),
          adcRaw: p.adc_raw,
          wetWeightG: p.wet_weight_g,
          dryWeightG: p.dry_weight_g,
          gravimetricPct,
          notes: p.notes || null,
        })
        .returning();

      const row = inserted[0];
      res.status(201).json({
        calibration: {
          ...row,
          sampledAt: row.sampledAt.toISOString(),
          createdAt: row.createdAt.toISOString(),
          authorEmail: req.appUser!.email,
          authorName: req.appUser!.displayName,
        },
      });
    } catch (error) {
      console.error('POST /api/calibrations error:', error);
      res.status(500).json({ error: 'Gagal menyimpan titik kalibrasi.' });
    }
  }
);

app.delete(
  '/api/calibrations/:id',
  apiLimiter,
  requireAuth,
  requireRole(['admin']),
  async (req: AuthRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID titik kalibrasi tidak valid.' });
      return;
    }

    try {
      const deleted = await db
        .delete(moistureCalibrations)
        .where(eq(moistureCalibrations.id, id))
        .returning({ id: moistureCalibrations.id });

      if (!deleted[0]) {
        res.status(404).json({ error: 'Titik kalibrasi tidak ditemukan.' });
        return;
      }
      res.json({ deletedId: deleted[0].id });
    } catch (error) {
      console.error('DELETE /api/calibrations error:', error);
      res.status(500).json({ error: 'Gagal menghapus titik kalibrasi.' });
    }
  }
);

// -----------------------------------------------------------------------------
// API Admin (khusus peran admin yang disetujui)
// -----------------------------------------------------------------------------
app.get(
  '/api/admin/users',
  apiLimiter,
  requireAuth,
  requireRole(['admin']),
  async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select({
          id: users.id,
          email: users.email,
          displayName: users.displayName,
          role: users.role,
          status: users.status,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(desc(users.createdAt));

      res.json({
        users: rows.map((u) => ({ ...u, createdAt: u.createdAt.toISOString() })),
      });
    } catch (error) {
      console.error('GET /api/admin/users error:', error);
      res.status(500).json({ error: 'Gagal memuat daftar pengguna.' });
    }
  }
);

app.patch(
  '/api/admin/users/:id',
  apiLimiter,
  requireAuth,
  requireRole(['admin']),
  async (req: AuthRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID pengguna tidak valid.' });
      return;
    }

    const parsed = updateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Perubahan pengguna tidak valid.' });
      return;
    }

    try {
      const updateData: { role?: string; status?: string; updatedAt: Date } = {
        updatedAt: new Date(),
      };
      if (parsed.data.role) updateData.role = parsed.data.role;
      if (parsed.data.status) updateData.status = parsed.data.status;

      const updated = await db
        .update(users)
        .set(updateData)
        .where(eq(users.id, id))
        .returning({
          id: users.id,
          email: users.email,
          displayName: users.displayName,
          role: users.role,
          status: users.status,
        });

      if (!updated[0]) {
        res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
        return;
      }

      res.json({ user: updated[0] });
    } catch (error) {
      console.error('PATCH /api/admin/users error:', error);
      res.status(500).json({ error: 'Gagal memperbarui pengguna.' });
    }
  }
);

app.post(
  '/api/admin/devices',
  apiLimiter,
  requireAuth,
  requireRole(['admin']),
  async (req: AuthRequest, res: Response) => {
    const parsed = createDeviceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Data perangkat tidak valid.',
        details: parsed.error.issues,
      });
      return;
    }

    try {
      const p = parsed.data;
      const plainKey = generateDeviceKey();
      const deviceKeyHash = hashDeviceKey(plainKey);

      const inserted = await db
        .insert(devices)
        .values({
          deviceId: p.device_id,
          name: p.name,
          village: p.village,
          latitude: p.latitude,
          longitude: p.longitude,
          intervalSeconds: p.interval_seconds,
          deviceKeyHash,
          active: true,
        })
        .returning();

      // Plaintext X-Device-Key hanya dikembalikan satu kali saat perangkat dibuat.
      res.status(201).json({
        device: sanitizeDevice(inserted[0]),
        device_key_once: plainKey,
        warning:
          'Simpan X-Device-Key ini sekarang. Kunci disimpan ter-hash dan tidak dapat dilihat lagi.',
      });
    } catch (error: unknown) {
      const pgCode =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: string }).code)
          : '';
      if (pgCode === '23505') {
        res.status(409).json({ error: 'ID perangkat sudah terdaftar.' });
        return;
      }
      console.error('POST /api/admin/devices error:', error);
      res.status(500).json({ error: 'Gagal menambahkan perangkat.' });
    }
  }
);

app.patch(
  '/api/admin/devices/:deviceId',
  apiLimiter,
  requireAuth,
  requireRole(['admin']),
  async (req: AuthRequest, res: Response) => {
    const parsed = updateDeviceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Perubahan perangkat tidak valid.' });
      return;
    }

    try {
      const deviceId = req.params['deviceId'];
      const p = parsed.data;
      const updateData: Partial<typeof devices.$inferInsert> = {};
      if (p.name !== undefined) updateData.name = p.name;
      if (p.village !== undefined) updateData.village = p.village;
      if (p.latitude !== undefined) updateData.latitude = p.latitude;
      if (p.longitude !== undefined) updateData.longitude = p.longitude;
      if (p.interval_seconds !== undefined)
        updateData.intervalSeconds = p.interval_seconds;
      if (p.active !== undefined) updateData.active = p.active;

      const updated = await db
        .update(devices)
        .set(updateData)
        .where(eq(devices.deviceId, deviceId))
        .returning();

      if (!updated[0]) {
        res.status(404).json({ error: 'Perangkat tidak ditemukan.' });
        return;
      }

      res.json({ device: sanitizeDevice(updated[0]) });
    } catch (error) {
      console.error('PATCH /api/admin/devices error:', error);
      res.status(500).json({ error: 'Gagal memperbarui perangkat.' });
    }
  }
);

app.post(
  '/api/admin/devices/:deviceId/rotate-key',
  apiLimiter,
  requireAuth,
  requireRole(['admin']),
  async (req: AuthRequest, res: Response) => {
    try {
      const deviceId = req.params['deviceId'];
      const plainKey = generateDeviceKey();
      const deviceKeyHash = hashDeviceKey(plainKey);

      const updated = await db
        .update(devices)
        .set({ deviceKeyHash })
        .where(eq(devices.deviceId, deviceId))
        .returning();

      if (!updated[0]) {
        res.status(404).json({ error: 'Perangkat tidak ditemukan.' });
        return;
      }

      res.json({
        device: sanitizeDevice(updated[0]),
        device_key_once: plainKey,
        warning:
          'Kunci lama langsung tidak berlaku. Perbarui konfigurasi ESP32 Anda.',
      });
    } catch (error) {
      console.error('Rotate device key error:', error);
      res.status(500).json({ error: 'Gagal merotasi kunci perangkat.' });
    }
  }
);


// 404 khusus API agar tidak jatuh ke index.html
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
});

// -----------------------------------------------------------------------------
// Penyajian Frontend (Vite middleware di dev, dist/ di produksi)
// -----------------------------------------------------------------------------
async function start() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    } else {
      app.get('*', (_req: Request, res: Response) => {
        res
          .status(503)
          .send('Hasil build belum tersedia. Jalankan "npm run build" terlebih dahulu.');
      });
    }
  }

  // Periksa status offline berkala walau tidak ada kiriman data baru
  const offlineCheckTimer = setInterval(() => {
    void syncOfflineAlerts();
  }, 60 * 1000);
  offlineCheckTimer.unref();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GAMBUT-SENTINEL server aktif di http://0.0.0.0:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
