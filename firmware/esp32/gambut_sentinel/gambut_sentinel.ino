/**
 * GAMBUT-SENTINEL — Firmware Arduino ESP32
 * Pemantauan Hidrologi Lahan Gambut (Studi Kasus Muaro Jambi)
 *
 * Sensor:
 * - Kelembapan tanah kapasitif : GPIO34 (ADC1)
 * - Suhu tanah DS18B20         : GPIO4  (tambahkan resistor pull-up 4,7 kOhm ke 3,3V)
 * - Tipping bucket curah hujan : GPIO27 (interupsi, INPUT_PULLUP)
 * - JSN-SR04T ultrasonik       : TRIG GPIO5, ECHO GPIO18
 *   >>> WAJIB: ECHO 5V JSN-SR04T lewat pembagi tegangan ke 3,3V sebelum masuk GPIO18! <<<
 *
 * Pustaka Arduino yang diperlukan:
 * - OneWire
 * - DallasTemperature
 * - ArduinoJson (versi 7.x)
 * - Bawaan core ESP32: WiFi, WiFiClientSecure, HTTPClient, LittleFS, time.h
 *
 * Sebelum mengunggah:
 * Salin secrets.example.h -> secrets.h, lalu isi WiFi, URL API HTTPS, DEVICE_ID, dan DEVICE_KEY.
 * JANGAN commit secrets.h ke Git.
 */

#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <LittleFS.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <ArduinoJson.h>
#include <time.h>
#include <math.h>

#include "config.h"
#include "secrets.h"

// ---------------------------------------------------------------------------
// Objek Sensor & Status Global
// ---------------------------------------------------------------------------
OneWire oneWire(PIN_DS18B20_DATA);
DallasTemperature ds18b20(&oneWire);

volatile unsigned long gRainTipCount = 0;
volatile unsigned long gLastTipUs = 0;

unsigned long gLastSendAttemptMs = 0;
unsigned long gSequenceCounter = 0;
bool gLittleFsReady = false;

struct SensorReading {
  bool moistureValid;
  float moisturePct;
  int moistureAdcRaw;

  bool waterDepthValid;
  float waterDepthCm;

  bool temperatureValid;
  float temperatureC;

  bool rainfallValid;
  float rainfallMm;
  unsigned long drainedTips;
};

// ---------------------------------------------------------------------------
// ISR Tipping Bucket (Debounce di IRAM)
// ---------------------------------------------------------------------------
void IRAM_ATTR onRainTipISR() {
  unsigned long nowUs = micros();
  if (nowUs - gLastTipUs > RAIN_DEBOUNCE_US) {
    gRainTipCount++;
    gLastTipUs = nowUs;
  }
}

// ---------------------------------------------------------------------------
// Helper Pengurutan Sederhana untuk Nilai Median
// ---------------------------------------------------------------------------
static float medianOfArray(float* values, int count) {
  for (int i = 0; i < count - 1; i++) {
    for (int j = i + 1; j < count; j++) {
      if (values[j] < values[i]) {
        float tmp = values[i];
        values[i] = values[j];
        values[j] = tmp;
      }
    }
  }
  if (count % 2 == 1) {
    return values[count / 2];
  }
  return (values[(count / 2) - 1] + values[count / 2]) / 2.0f;
}

static float round1(float value) {
  return roundf(value * 10.0f) / 10.0f;
}

// ---------------------------------------------------------------------------
// Pembacaan Sensor + Deteksi Kerusakan (mengembalikan valid=false -> null)
// ---------------------------------------------------------------------------
SensorReading readAllSensors() {
  SensorReading out{};

  // 1. Kelembapan tanah kapasitif (median 9 sampel ADC)
  float adcSamples[9];
  for (int i = 0; i < 9; i++) {
    adcSamples[i] = static_cast<float>(analogRead(PIN_SOIL_MOISTURE_ADC));
    delay(25);
  }
  float adcMedian = medianOfArray(adcSamples, 9);
  if (adcMedian < MOISTURE_RAW_MIN_VALID || adcMedian > MOISTURE_RAW_MAX_VALID ||
      MOISTURE_DRY_ADC == MOISTURE_WET_ADC) {
    out.moistureValid = false;
  } else {
    float frac = (static_cast<float>(MOISTURE_DRY_ADC) - adcMedian) /
                 static_cast<float>(MOISTURE_DRY_ADC - MOISTURE_WET_ADC);
    float pct = constrain(frac * 100.0f, 0.0f, 100.0f);
    out.moistureValid = true;
    out.moisturePct = round1(pct);
    out.moistureAdcRaw = static_cast<int>(roundf(adcMedian));
  }

  // 2. Suhu tanah DS18B20
  ds18b20.requestTemperatures();
  float tempC = ds18b20.getTempCByIndex(0);
  if (tempC == DEVICE_DISCONNECTED_C || tempC == 85.0f || tempC < -10.0f || tempC > 70.0f) {
    // -127°C = kabel putus/sensor tidak terbaca; 85°C = nilai reset daya awal
    out.temperatureValid = false;
  } else {
    out.temperatureValid = true;
    out.temperatureC = round1(tempC);
  }

  // 3. Muka air JSN-SR04T (median dari maksimal 5 pengukuran valid)
  float distSamples[5];
  int validDistCount = 0;
  for (int attempt = 0; attempt < 5; attempt++) {
    digitalWrite(PIN_JSN_TRIG, LOW);
    delayMicroseconds(4);
    digitalWrite(PIN_JSN_TRIG, HIGH);
    delayMicroseconds(15);
    digitalWrite(PIN_JSN_TRIG, LOW);

    // Timeout 35 ms (~600 cm pulang-pergi)
    unsigned long durationUs = pulseIn(PIN_JSN_ECHO, HIGH, 35000UL);
    if (durationUs > 0) {
      float distanceCm = (durationUs * 0.0343f) / 2.0f;
      if (distanceCm >= JSN_MIN_DISTANCE_CM && distanceCm <= JSN_MAX_DISTANCE_CM) {
        distSamples[validDistCount++] = distanceCm;
      }
    }
    delay(80); // Jeda antar pulsa untuk mencegah pantulan sisa
  }

  if (validDistCount >= 3) {
    float medianDistanceCm = medianOfArray(distSamples, validDistCount);
    // Positif = muka air makin dalam di bawah permukaan gambut
    float depthCm = medianDistanceCm - SENSOR_HEIGHT_CM;
    if (depthCm >= WATER_DEPTH_MIN_VALID_CM && depthCm <= WATER_DEPTH_MAX_VALID_CM) {
      out.waterDepthValid = true;
      out.waterDepthCm = round1(depthCm);
    } else {
      out.waterDepthValid = false;
    }
  } else {
    // Gagal membaca atau berada di zona buta (<25 cm) -> kirim null, bukan 0
    out.waterDepthValid = false;
  }

  // 4. Tipping bucket curah hujan sejak kiriman sebelumnya
  noInterrupts();
  unsigned long tips = gRainTipCount;
  gRainTipCount = 0;
  interrupts();

  float rainMm = static_cast<float>(tips) * MM_PER_TIP;
  out.drainedTips = tips;
  if (rainMm < 0.0f || rainMm > 500.0f) {
    out.rainfallValid = false;
  } else {
    out.rainfallValid = true;
    out.rainfallMm = round1(rainMm);
  }

  return out;
}

// ---------------------------------------------------------------------------
// WiFi & Sinkron Waktu NTP
// ---------------------------------------------------------------------------
bool ensureWifiConnected() {
  if (WiFi.status() == WL_CONNECTED) {
    return true;
  }
  Serial.printf("[WiFi] Menghubungkan ke %s ...\n", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long startMs = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - startMs < WIFI_CONNECT_TIMEOUT_MS) {
    delay(400);
    Serial.print('.');
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("[WiFi] Terhubung. IP: ");
    Serial.println(WiFi.localIP());
    return true;
  }
  Serial.println("[WiFi] Gagal terhubung (timeout).");
  return false;
}

bool getIsoTimestampUtc(String& outIso, time_t& outEpoch) {
  time_t nowEpoch = time(nullptr);
  if (nowEpoch < 1700000000) {
    // Belum tersinkronisasi (masih tahun lama/1970)
    return false;
  }
  struct tm utcInfo;
  gmtime_r(&nowEpoch, &utcInfo);
  char buf[32];
  strftime(buf, sizeof(buf), "%Y-%m-%dT%H:%M:%SZ", &utcInfo);
  outIso = String(buf);
  outEpoch = nowEpoch;
  return true;
}

void syncNtpTime() {
  configTime(GMT_OFFSET_SEC, DAYLIGHT_OFFSET_SEC, NTP_SERVER_1, NTP_SERVER_2, NTP_SERVER_3);
  Serial.print("[NTP] Menyinkronkan waktu");
  String iso;
  time_t epoch = 0;
  for (int i = 0; i < 15; i++) {
    if (getIsoTimestampUtc(iso, epoch)) {
      Serial.printf("\n[NTP] Tersinkron: %s\n", iso.c_str());
      return;
    }
    Serial.print('.');
    delay(500);
  }
  Serial.println("\n[NTP] Belum tersinkron (akan dicoba ulang pada siklus berikutnya).");
}

// ---------------------------------------------------------------------------
// Antrean Offline LittleFS (NDJSON)
// ---------------------------------------------------------------------------
size_t countQueueLines() {
  if (!gLittleFsReady || !LittleFS.exists(OFFLINE_QUEUE_PATH)) {
    return 0;
  }
  File f = LittleFS.open(OFFLINE_QUEUE_PATH, FILE_READ);
  if (!f) return 0;
  size_t lines = 0;
  while (f.available()) {
    if (f.read() == '\n') lines++;
  }
  f.close();
  return lines;
}

void enqueueOffline(const String& payload) {
  if (!gLittleFsReady) {
    Serial.println("[Queue] LittleFS tidak siap; data tidak dapat diantrekan.");
    return;
  }

  // Jika penuh, buang baris tertua agar memori flash tidak penuh
  size_t existing = countQueueLines();
  if (existing >= MAX_OFFLINE_QUEUE_LINES) {
    File in = LittleFS.open(OFFLINE_QUEUE_PATH, FILE_READ);
    File out = LittleFS.open("/offline_tmp.ndjson", FILE_WRITE);
    if (in && out) {
      if (in.available()) {
        in.readStringUntil('\n'); // buang 1 baris paling lama
      }
      while (in.available()) {
        String line = in.readStringUntil('\n');
        line.trim();
        if (line.length() > 0) {
          out.println(line);
        }
      }
      in.close();
      out.close();
      LittleFS.remove(OFFLINE_QUEUE_PATH);
      LittleFS.rename("/offline_tmp.ndjson", OFFLINE_QUEUE_PATH);
    } else {
      if (in) in.close();
      if (out) out.close();
    }
  }

  File f = LittleFS.open(OFFLINE_QUEUE_PATH, FILE_APPEND);
  if (!f) {
    Serial.println("[Queue] Gagal membuka file antrean untuk append.");
    return;
  }
  f.println(payload);
  f.close();
  Serial.println("[Queue] Payload disimpan ke antrean offline LittleFS.");
}

// ---------------------------------------------------------------------------
// Pengiriman HTTPS POST dengan X-Device-Key & Retry Backoff
// ---------------------------------------------------------------------------
// Return:
//  1 = berhasil (200/201, termasuk duplicate_ignored)
//  0 = gagal sementara (jaringan/5xx) -> boleh disimpan ke antrean offline
// -1 = gagal permanen (400/401 payload atau X-Device-Key salah) -> jangan ulangi terus
int postReadingJson(const String& jsonBody) {
  if (WiFi.status() != WL_CONNECTED) {
    return 0;
  }

  WiFiClientSecure client;
  if (strlen(SERVER_ROOT_CA_PEM) > 0) {
    client.setCACert(SERVER_ROOT_CA_PEM);
  } else if (ALLOW_INSECURE_TLS_FOR_DEV == 1) {
    Serial.println("[PERINGATAN TLS] Mode insecure aktif hanya untuk uji lab!");
    client.setInsecure();
  } else {
    Serial.println("[TLS] SERVER_ROOT_CA_PEM kosong. Isi CA di secrets.h untuk HTTPS aman.");
    return 0;
  }

  for (int attempt = 1; attempt <= HTTP_MAX_RETRIES; attempt++) {
    HTTPClient http;
    http.setTimeout(HTTP_TIMEOUT_MS);

    if (!http.begin(client, API_ENDPOINT_URL)) {
      Serial.println("[HTTP] Gagal menginisialisasi koneksi HTTPS.");
      return 0;
    }

    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-Device-Key", DEVICE_KEY);

    int statusCode = http.POST(jsonBody);
    String respBody = http.getString();
    http.end();

    if (statusCode == 200 || statusCode == 201) {
      Serial.printf("[HTTP] Sukses (%d): %s\n", statusCode, respBody.c_str());
      return 1;
    }
    if (statusCode == 400 || statusCode == 401 || statusCode == 403) {
      Serial.printf("[HTTP] Ditolak server (%d): %s\n", statusCode, respBody.c_str());
      return -1;
    }

    Serial.printf("[HTTP] Percobaan %d/%d gagal (%d). Backoff...\n",
                  attempt, HTTP_MAX_RETRIES, statusCode);
    if (attempt < HTTP_MAX_RETRIES) {
      delay(2000UL * (1UL << (attempt - 1))); // 2s, 4s
    }
  }
  return 0;
}

void flushOfflineQueue() {
  if (!gLittleFsReady || !LittleFS.exists(OFFLINE_QUEUE_PATH)) {
    return;
  }
  if (WiFi.status() != WL_CONNECTED) {
    return;
  }

  File in = LittleFS.open(OFFLINE_QUEUE_PATH, FILE_READ);
  if (!in) return;

  File remaining = LittleFS.open("/offline_tmp.ndjson", FILE_WRITE);
  if (!remaining) {
    in.close();
    return;
  }

  size_t sentCount = 0;
  size_t keptCount = 0;
  bool networkBroken = false;

  while (in.available()) {
    String line = in.readStringUntil('\n');
    line.trim();
    if (line.length() == 0) continue;

    if (!networkBroken && sentCount < MAX_FLUSH_PER_CYCLE) {
      int result = postReadingJson(line);
      if (result == 1 || result == -1) {
        sentCount++;
        continue;
      }
      networkBroken = true;
    }
    remaining.println(line);
    keptCount++;
  }

  in.close();
  remaining.close();

  LittleFS.remove(OFFLINE_QUEUE_PATH);
  if (keptCount > 0) {
    LittleFS.rename("/offline_tmp.ndjson", OFFLINE_QUEUE_PATH);
    Serial.printf("[Queue] Terkirim ulang: %u, masih mengantre: %u\n",
                  static_cast<unsigned>(sentCount), static_cast<unsigned>(keptCount));
  } else {
    LittleFS.remove("/offline_tmp.ndjson");
    if (sentCount > 0) {
      Serial.printf("[Queue] Semua antrean terkirim (%u data).\n",
                    static_cast<unsigned>(sentCount));
    }
  }
}

// ---------------------------------------------------------------------------
// Penyusunan Payload JSON (sensor rusak wajib bernilai null, bukan 0)
// ---------------------------------------------------------------------------
String buildPayloadJson(const SensorReading& r, const String& isoTimestamp, time_t epoch) {
  JsonDocument doc;
  gSequenceCounter++;

  String messageId = String(DEVICE_ID) + "-" + String(static_cast<unsigned long>(epoch)) +
                     "-" + String(gSequenceCounter);

  doc["message_id"] = messageId;
  doc["device_id"] = DEVICE_ID;
  doc["timestamp"] = isoTimestamp;
  doc["is_simulated"] = false;

  if (r.moistureValid) {
    doc["soil_moisture"] = r.moisturePct;
    doc["soil_moisture_adc"] = r.moistureAdcRaw;
  } else {
    doc["soil_moisture"] = nullptr;
    doc["soil_moisture_adc"] = nullptr;
  }

  if (r.waterDepthValid) {
    doc["water_table_depth"] = r.waterDepthCm;
  } else {
    doc["water_table_depth"] = nullptr;
  }

  if (r.temperatureValid) {
    doc["soil_temperature"] = r.temperatureC;
  } else {
    doc["soil_temperature"] = nullptr;
  }

  if (r.rainfallValid) {
    doc["rainfall"] = r.rainfallMm;
  } else {
    doc["rainfall"] = nullptr;
  }

  String output;
  serializeJson(doc, output);
  return output;
}

// ---------------------------------------------------------------------------
// Siklus Pengukuran & Pengiriman
// ---------------------------------------------------------------------------
void runMeasurementCycle() {
  bool wifiOk = ensureWifiConnected();
  String isoTime;
  time_t epoch = 0;

  if (wifiOk) {
    if (!getIsoTimestampUtc(isoTime, epoch)) {
      syncNtpTime();
    }
    flushOfflineQueue();
  }

  SensorReading reading = readAllSensors();
  if (!getIsoTimestampUtc(isoTime, epoch)) {
    // Jika belum pernah dapat waktu NTP valid, kembalikan jungkitan hujan agar tidak hilang
    noInterrupts();
    gRainTipCount += reading.drainedTips;
    interrupts();
    Serial.println("[NTP] Waktu valid belum tersedia; pengiriman ditunda.");
    return;
  }

  String payload = buildPayloadJson(reading, isoTime, epoch);
  Serial.println("[Data] Payload: " + payload);

  if (!wifiOk) {
    enqueueOffline(payload);
    return;
  }

  int result = postReadingJson(payload);
  if (result == 0) {
    enqueueOffline(payload);
  }
}

// ---------------------------------------------------------------------------
// Setup & Loop
// ---------------------------------------------------------------------------
void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("\n=== GAMBUT-SENTINEL ESP32 ===");
  Serial.printf("Perangkat: %s | Interval: %d detik\n", DEVICE_ID, SEND_INTERVAL_SECONDS);

  pinMode(PIN_SOIL_MOISTURE_ADC, INPUT);
  analogReadResolution(12);

  pinMode(PIN_JSN_TRIG, OUTPUT);
  digitalWrite(PIN_JSN_TRIG, LOW);
  pinMode(PIN_JSN_ECHO, INPUT);

  pinMode(PIN_RAIN_TIP_INT, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(PIN_RAIN_TIP_INT), onRainTipISR, FALLING);

  ds18b20.begin();

  gLittleFsReady = LittleFS.begin(true);
  if (!gLittleFsReady) {
    Serial.println("[LittleFS] Gagal mount filesystem offline.");
  }

  if (ensureWifiConnected()) {
    syncNtpTime();
  }

  // Kirim pembacaan pertama segera setelah boot
  runMeasurementCycle();
  gLastSendAttemptMs = millis();
}

void loop() {
  unsigned long intervalMs = static_cast<unsigned long>(SEND_INTERVAL_SECONDS) * 1000UL;
  if (millis() - gLastSendAttemptMs >= intervalMs) {
    gLastSendAttemptMs = millis();
    runMeasurementCycle();
  }
  delay(250);
}
