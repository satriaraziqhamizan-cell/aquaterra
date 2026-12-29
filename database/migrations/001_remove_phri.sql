-- Migrasi aman Tahap 1 Perbaikan: hapus konfigurasi bobot PHRI dari system_settings.
-- Tidak ada kolom PHRI pada tabel users, devices, readings, alerts, atau field_verifications.
-- Aman dijalankan berulang kali (idempotent).

UPDATE system_settings
SET
  value_json = (value_json::jsonb - 'phriWeights')::text,
  updated_at = NOW()
WHERE
  key = 'app_config'
  AND jsonb_typeof(value_json::jsonb) = 'object'
  AND (value_json::jsonb ? 'phriWeights');
