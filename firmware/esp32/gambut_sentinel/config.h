#pragma once

/**
 * KONFIGURASI PIN & KALIBRASI — GAMBUT-SENTINEL ESP32
 * Tidak berisi rahasia atau kata sandi (kredensial ada di secrets.h).
 */

// ---------------------------------------------------------------------------
// 1. Pemetaan Pin GPIO ESP32
// ---------------------------------------------------------------------------
// Kelembapan tanah kapasitif (analog ADC1 agar tidak bentrok dengan WiFi)
constexpr int PIN_SOIL_MOISTURE_ADC = 34;

// Sensor suhu tanah DS18B20 (tambahkan resistor pull-up 4,7 kOhm ke 3,3V)
constexpr int PIN_DS18B20_DATA = 4;

// Penakar hujan tipping bucket (saklar reed ke GND, gunakan INPUT_PULLUP)
constexpr int PIN_RAIN_TIP_INT = 27;

// Sensor ultrasonik tahan air JSN-SR04T
// PERINGATAN KESELAMATAN:
// Pin ECHO pada modul JSN-SR04T bertegangan 5V!
// WAJIB lewat pembagi tegangan (mis. R1 = 1 kOhm, R2 = 2 kOhm -> ~3,33V)
// sebelum masuk ke GPIO18 ESP32.
constexpr int PIN_JSN_TRIG = 5;
constexpr int PIN_JSN_ECHO = 18;

// ---------------------------------------------------------------------------
// 2. Konstanta Kalibrasi (WAJIB sesuaikan dengan hasil kalibrasi lapangan)
// ---------------------------------------------------------------------------
// Sensor kelembapan tanah kapasitif (ADC 12-bit ESP32: 0..4095)
// Ukur nilai saat probe kering di udara (DRY_ADC) dan saat jenuh air/gambut basah (WET_ADC).
constexpr int MOISTURE_DRY_ADC = 3250;
constexpr int MOISTURE_WET_ADC = 1350;

// Batas deteksi sensor kelembapan putus / korsleting (kirim null jika di luar batas)
constexpr int MOISTURE_RAW_MIN_VALID = 150;
constexpr int MOISTURE_RAW_MAX_VALID = 4050;

// JSN-SR04T: tinggi pemasangan ujung transduser di atas permukaan gambut (cm).
// Contoh: jika permukaan gambut berada 60 cm di bawah transduser, maka:
// water_table_depth (cm di bawah permukaan) = distance_cm - SENSOR_HEIGHT_CM.
// Pastikan jarak ke muka air tertinggi tetap > JSN_MIN_DISTANCE_CM (zona buta ~20-25 cm).
constexpr float SENSOR_HEIGHT_CM = 60.0f;

// Batas jarak valid JSN-SR04T (zona buta minimum ~20-25 cm, maksimum ~450 cm)
constexpr float JSN_MIN_DISTANCE_CM = 25.0f;
constexpr float JSN_MAX_DISTANCE_CM = 400.0f;

// Batas kewajaran kedalaman muka air yang diterima API server (-50..300 cm)
constexpr float WATER_DEPTH_MIN_VALID_CM = -50.0f;
constexpr float WATER_DEPTH_MAX_VALID_CM = 300.0f;

// Curah hujan per jungkitan tipping bucket (mm/tip)
// Ukur volume air per tip (ml) dibagi luas corong (cm2) x 10.
constexpr float MM_PER_TIP = 0.2f;

// Debounce saklar reed tipping bucket (mikrodetik)
constexpr unsigned long RAIN_DEBOUNCE_US = 50000UL;

// ---------------------------------------------------------------------------
// 3. Sinkron Waktu NTP, Pengiriman, dan Antrean Offline
// ---------------------------------------------------------------------------
constexpr const char* NTP_SERVER_1 = "id.pool.ntp.org";
constexpr const char* NTP_SERVER_2 = "pool.ntp.org";
constexpr const char* NTP_SERVER_3 = "time.google.com";

// Zona waktu UTC untuk timestamp ISO 8601 yang dikirim ke server (akhiran 'Z')
constexpr long GMT_OFFSET_SEC = 0;
constexpr int DAYLIGHT_OFFSET_SEC = 0;

// Batas waktu & percobaan kirim ulang
constexpr unsigned long WIFI_CONNECT_TIMEOUT_MS = 20000UL;
constexpr unsigned long HTTP_TIMEOUT_MS = 12000UL;
constexpr int HTTP_MAX_RETRIES = 3;

// File antrean offline pada LittleFS (maks. 200 kiriman agar memori flash aman)
constexpr const char* OFFLINE_QUEUE_PATH = "/offline_queue.ndjson";
constexpr size_t MAX_OFFLINE_QUEUE_LINES = 200;
constexpr size_t MAX_FLUSH_PER_CYCLE = 10;
