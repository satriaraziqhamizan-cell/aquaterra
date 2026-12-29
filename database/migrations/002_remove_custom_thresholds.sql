-- Migrasi aman Tahap 2 Perbaikan: hapus ambang buatan sendiri
-- (waterTableAlertCm, moistureLowPct, tempHighC) dari system_settings.
-- Batas 40 cm kini ditetapkan langsung di kode (src/lib/waterStatus.ts)
-- dengan sumber PP No. 57 Tahun 2016. Aman dijalankan berulang kali.

UPDATE system_settings
SET
  value_json = (
    (value_json::jsonb)
    - 'waterTableAlertCm'
    - 'moistureLowPct'
    - 'tempHighC'
  )::text,
  updated_at = NOW()
WHERE
  key = 'app_config'
  AND jsonb_typeof(value_json::jsonb) = 'object';

DELETE FROM system_settings
WHERE
  key = 'app_config'
  AND jsonb_typeof(value_json::jsonb) = 'object'
  AND (value_json::jsonb) = '{}'::jsonb;
