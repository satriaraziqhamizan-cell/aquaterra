import {
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  role: text('role').notNull().default('tamu'), // 'admin' | 'petugas' | 'tamu'
  status: text('status').notNull().default('menunggu'), // 'menunggu' | 'disetujui' | 'ditolak'
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const devices = pgTable('devices', {
  id: serial('id').primaryKey(),
  deviceId: text('device_id').notNull().unique(), // Contoh: GS-JBI-001
  name: text('name').notNull(),
  village: text('village').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  intervalSeconds: integer('interval_seconds').notNull().default(300),
  deviceKeyHash: text('device_key_hash').notNull(), // Format: salt:scryptHash
  active: boolean('active').notNull().default(true),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const readings = pgTable(
  'readings',
  {
    id: serial('id').primaryKey(),
    messageId: text('message_id').notNull().unique(), // Idempotency key
    deviceId: text('device_id')
      .notNull()
      .references(() => devices.deviceId, { onDelete: 'cascade' }),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
    soilMoisture: doublePrecision('soil_moisture'), // indeks relatif (%), atau terkalibrasi basis kering (>100% diizinkan), null jika sensor rusak
    soilMoistureAdc: integer('soil_moisture_adc'), // nilai ADC mentah 12-bit ESP32 (0-4095), null jika belum dikirim/rusak
    waterTableDepth: doublePrecision('water_table_depth'), // cm di bawah permukaan, positif = makin dalam
    soilTemperature: doublePrecision('soil_temperature'), // °C
    rainfall: doublePrecision('rainfall'), // mm sejak kiriman sebelumnya
    isSimulated: boolean('is_simulated').notNull().default(false),
  },
  (table) => [
    index('readings_device_recorded_idx').on(table.deviceId, table.recordedAt),
  ]
);

export const moistureCalibrations = pgTable(
  'moisture_calibrations',
  {
    id: serial('id').primaryKey(),
    deviceId: text('device_id')
      .notNull()
      .references(() => devices.deviceId, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    sampledAt: timestamp('sampled_at', { withTimezone: true }).defaultNow().notNull(),
    adcRaw: integer('adc_raw').notNull(), // 0 - 4095 (ADC1 12-bit ESP32)
    wetWeightG: doublePrecision('wet_weight_g').notNull(),
    dryWeightG: doublePrecision('dry_weight_g').notNull(),
    gravimetricPct: doublePrecision('gravimetric_pct').notNull(), // (basah - kering) / kering * 100; bisa > 100%
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('moisture_cal_device_sampled_idx').on(table.deviceId, table.sampledAt),
  ]
);

export const alerts = pgTable(
  'alerts',
  {
    id: serial('id').primaryKey(),
    deviceId: text('device_id')
      .notNull()
      .references(() => devices.deviceId, { onDelete: 'cascade' }),
    readingId: integer('reading_id').references(() => readings.id, {
      onDelete: 'set null',
    }),
    level: text('level').notNull(), // 'melewati_batas' | 'sensor_rusak' | 'offline'
    title: text('title').notNull(),
    message: text('message').notNull(),
    acknowledged: boolean('acknowledged').notNull().default(false),
    acknowledgedBy: integer('acknowledged_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('alerts_device_created_idx').on(table.deviceId, table.createdAt),
  ]
);

export const fieldVerifications = pgTable(
  'field_verifications',
  {
    id: serial('id').primaryKey(),
    deviceId: text('device_id')
      .notNull()
      .references(() => devices.deviceId, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    observedAt: timestamp('observed_at', { withTimezone: true }).defaultNow().notNull(),
    latitude: doublePrecision('latitude'),
    longitude: doublePrecision('longitude'),
    photoUrl: text('photo_url'),
    condition: text('condition').notNull(), // 'normal' | 'kering' | 'basah' | 'sensor_bermasalah'
    notes: text('notes').notNull(),
    actionTaken: text('action_taken').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('field_verif_device_observed_idx').on(table.deviceId, table.observedAt),
  ]
);

export const systemSettings = pgTable('system_settings', {
  key: text('key').primaryKey(),
  valueJson: text('value_json').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export type DbUser = typeof users.$inferSelect;
export type DbDevice = typeof devices.$inferSelect;
export type DbReading = typeof readings.$inferSelect;
export type DbMoistureCalibration = typeof moistureCalibrations.$inferSelect;
export type DbAlert = typeof alerts.$inferSelect;
export type DbFieldVerification = typeof fieldVerifications.$inferSelect;
export type DbSystemSetting = typeof systemSettings.$inferSelect;
