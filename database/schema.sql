-- Skema Database PostgreSQL — GAMBUT-SENTINEL
-- Kompatibel dengan Google Cloud SQL for PostgreSQL maupun Supabase PostgreSQL.
-- Sumber kebenaran ORM: src/db/schema.ts (Drizzle ORM).

-- 1. Tabel pengguna & kontrol peran (admin / petugas / tamu)
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  uid TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  display_name TEXT,
  role TEXT NOT NULL DEFAULT 'tamu',          -- 'admin' | 'petugas' | 'tamu'
  status TEXT NOT NULL DEFAULT 'menunggu',    -- 'menunggu' | 'disetujui' | 'ditolak'
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabel perangkat ESP32 (kunci disimpan ter-hash scrypt format salt:hash)
CREATE TABLE IF NOT EXISTS devices (
  id SERIAL PRIMARY KEY,
  device_id TEXT NOT NULL UNIQUE,             -- contoh: GS-JBI-001
  name TEXT NOT NULL,
  village TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  interval_seconds INTEGER NOT NULL DEFAULT 300,
  device_key_hash TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  last_seen_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabel pembacaan sensor (message_id unik untuk idempotensi kirim ulang)
CREATE TABLE IF NOT EXISTS readings (
  id SERIAL PRIMARY KEY,
  message_id TEXT NOT NULL UNIQUE,
  device_id TEXT NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
  recorded_at TIMESTAMPTZ NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  soil_moisture DOUBLE PRECISION,             -- indeks relatif (%) atau kadar air basis kering (>100% diizinkan)
  soil_moisture_adc INTEGER,                  -- nilai ADC mentah 12-bit ESP32 (0-4095), NULL jika belum dikirim/rusak
  water_table_depth DOUBLE PRECISION,         -- cm di bawah permukaan (positif = makin dalam)
  soil_temperature DOUBLE PRECISION,          -- °C
  rainfall DOUBLE PRECISION,                  -- mm sejak kiriman sebelumnya
  is_simulated BOOLEAN NOT NULL DEFAULT FALSE -- TRUE untuk data SIMULASI
);

CREATE INDEX IF NOT EXISTS readings_device_recorded_idx
  ON readings (device_id, recorded_at);

-- 3b. Tabel titik kalibrasi gravimetri kelembapan tanah per perangkat
CREATE TABLE IF NOT EXISTS moisture_calibrations (
  id SERIAL PRIMARY KEY,
  device_id TEXT NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  sampled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  adc_raw INTEGER NOT NULL,                   -- 0-4095
  wet_weight_g DOUBLE PRECISION NOT NULL,
  dry_weight_g DOUBLE PRECISION NOT NULL,
  gravimetric_pct DOUBLE PRECISION NOT NULL,  -- (basah - kering) / kering * 100; bisa > 100%
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS moisture_cal_device_sampled_idx
  ON moisture_calibrations (device_id, sampled_at);

-- 4. Tabel peringatan otomatis berbasis aturan
CREATE TABLE IF NOT EXISTS alerts (
  id SERIAL PRIMARY KEY,
  device_id TEXT NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
  reading_id INTEGER REFERENCES readings(id) ON DELETE SET NULL,
  level TEXT NOT NULL,                        -- 'melewati_batas' | 'sensor_rusak' | 'offline'
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  acknowledged_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS alerts_device_created_idx
  ON alerts (device_id, created_at);

-- 5. Tabel verifikasi lapangan oleh petugas/admin
CREATE TABLE IF NOT EXISTS field_verifications (
  id SERIAL PRIMARY KEY,
  device_id TEXT NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  observed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  photo_url TEXT,
  condition TEXT NOT NULL,                    -- 'normal' | 'kering' | 'basah' | 'sensor_bermasalah'
  notes TEXT NOT NULL,
  action_taken TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS field_verif_device_observed_idx
  ON field_verifications (device_id, observed_at);

-- 6. Tabel pengaturan sistem (tanpa bobot PHRI & tanpa ambang manual)
CREATE TABLE IF NOT EXISTS system_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
