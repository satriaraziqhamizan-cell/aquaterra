# Panduan Wiring & Kalibrasi ESP32 — GAMBUT-SENTINEL

Dokumen ini memandu perakitan, keselamatan tegangan, dan kalibrasi unit lapangan **ESP32** sebelum terhubung ke server `POST /api/readings`.

> **PENTING:** File `secrets.h` berisi kata sandi WiFi dan `X-Device-Key`. File tersebut **tidak boleh** di-commit ke Git atau diletakkan di folder `public/`.

---

## 1. Pemetaan Pin & Wiring

| Komponen | Pin Sensor | Pin ESP32 | Catatan Keselamatan |
| :--- | :--- | :--- | :--- |
| **Kelembapan tanah kapasitif** | `AOUT` | `GPIO34` | Gunakan ADC1 agar tidak bentrok dengan WiFi. Catu `3,3V` dan `GND`. |
| **Suhu tanah DS18B20** | `DQ` (kuning/putih) | `GPIO4` | Wajib pasang **resistor pull-up 4,7 kΩ** di antara `3,3V` dan `GPIO4`. |
| **Tipping bucket (hujan)** | 2 kabel reed switch | `GPIO27` & `GND` | Menggunakan `INPUT_PULLUP` internal dengan debounce 50 ms. |
| **JSN-SR04T (muka air)** | `TRIG` | `GPIO5` | Output sinyal pemicu dari ESP32 (`3,3V`). |
| **JSN-SR04T (muka air)** | `ECHO` | `GPIO18` *(lewat pembagi tegangan)* | **WAJIB! Output ECHO bertegangan 5V** — dapat merusak pin ESP32 bila disambung langsung. |

---

## 2. Skema Pembagi Tegangan ECHO 5V → 3,3V (Wajib)

Gunakan `R1 = 1 kΩ` dan `R2 = 2 kΩ` (atau `R1 = 10 kΩ` dan `R2 = 20 kΩ` dengan presisi 1%):

```text
JSN-SR04T ECHO (5V) ──[ R1 = 1 kΩ ]──┬──► ESP32 GPIO18 (≈ 3,33V)
                                     │
                                [ R2 = 2 kΩ ]
                                     │
                                    GND
```

Perhitungan tegangan keluar:

```text
Vout = 5V × (R2 / (R1 + R2)) = 5V × (2 / 3) ≈ 3,33V
```

Gunakan GND bersama (*common ground*) antara adaptor 5V, modul JSN-SR04T, dan papan ESP32.

---

## 3. Pustaka Arduino yang Diperlukan

Pasang melalui **Library Manager** di Arduino IDE:
1. `OneWire`
2. `DallasTemperature`
3. `ArduinoJson` (versi **7.x**)
4. Paket board **esp32** oleh Espressif Systems (sudah mencakup `WiFi`, `WiFiClientSecure`, `HTTPClient`, `LittleFS`, dan `time.h`).

### Langkah Menyiapkan `secrets.h`
1. Salin `firmware/esp32/gambut_sentinel/secrets.example.h` menjadi `secrets.h` di folder yang sama.
2. Isi:
   - `WIFI_SSID` dan `WIFI_PASSWORD`
   - `API_ENDPOINT_URL`: contoh `https://domain-anda.run.app/api/readings`
   - `DEVICE_ID`: contoh `GS-JBI-001` (sesuai yang didaftarkan admin di menu **Pengaturan**)
   - `DEVICE_KEY`: salin kunci unik yang tampil sekali saat perangkat dibuat/dirotasi
   - `SERVER_ROOT_CA_PEM`: isi dengan sertifikat Root CA domain server Anda untuk verifikasi HTTPS.
     *(Contoh mengambil rantai sertifikat dengan OpenSSL: `openssl s_client -showcerts -connect domain-anda:443 </dev/null`)*

---

## 4. Panduan Kalibrasi Sensor

### A. Kelembapan Tanah Kapasitif (`GPIO34`)
1. Buka **Serial Monitor** (115200 baud) atau jalankan sketsa uji `analogRead(34)`.
2. Catat nilai rata-rata saat probe bersih & **kering di udara bebas** → isi ke `MOISTURE_DRY_ADC` di `config.h`.
3. Celupkan probe hingga garis batas aman (jangan rendam komponen elektronik atas!) di air/gambut jenuh, catat nilai rata-rata → isi ke `MOISTURE_WET_ADC`.
4. Jika nilai mentah berada di luar `150..4050`, firmware otomatis mengirim `null` (sensor dianggap putus/korsleting, bukan `0%`).

### B. Muka Air Ultrasonik JSN-SR04T (`GPIO5` / `GPIO18`)
- **Perhatikan jarak minimum (zona buta) JSN-SR04T:** sensor tidak dapat mengukur dengan benar di bawah **±20–25 cm**. Pada `config.h`, `JSN_MIN_DISTANCE_CM` diatur ke `25.0 cm`.
- Pasang transduser **minimal 25 cm di atas muka air tertinggi** yang mungkin terjadi saat banjir/pasang.
- Ukur tinggi fisik dari ujung transduser ke titik `0 cm` permukaan gambut → isi ke `SENSOR_HEIGHT_CM`.
- Rumus firmware:
  ```text
  water_table_depth (cm di bawah permukaan) = distance_cm - SENSOR_HEIGHT_CM
  ```
  *(Angka positif = muka air semakin dalam; garis acuan PP 57/2016 berada pada **40 cm**).*
- Jika gema tidak terbaca atau berada di bawah 25 cm, firmware mengirim `null` (bukan `0`).
- **Catatan lapangan:** kondensasi uap air, sarang serangga, atau pipa sempit dapat memantulkan gelombang. Gunakan pipa *stilling well* berlubang dengan diameter cukup lebar (≥ 4 inci) bila memungkinkan.

### C. Curah Hujan Tipping Bucket (`GPIO27`)
1. Ukur luas penampang corong penakar hujan (`A = π × r²` dalam `cm²`).
2. Tuangkan air secara perlahan menggunakan suntikan/gelas ukur sebanyak `V` mL hingga terjadi tepat `N` jungkitan (mis. 10 jungkitan).
3. Hitung milimeter per jungkitan:
   ```text
   MM_PER_TIP = ((V / N) / A) × 10
   ```
   Contoh: bila `V = 50 mL`, `N = 10` (5 mL/tip), diameter corong `17,8 cm` (`A ≈ 249 cm²`), maka `MM_PER_TIP ≈ 0,20 mm`.
4. Isi hasilnya ke `MM_PER_TIP` di `config.h`.

---

## 5. Perilaku Offline & Idempotensi
- Jika WiFi atau HTTPS gagal setelah percobaan ulang (*retry backoff* 2 detik dan 4 detik), payload JSON disimpan di antrean **LittleFS** (`/offline_queue.ndjson`, batas 200 baris).
- Saat koneksi pulih pada siklus berikutnya, firmware mengirim ulang antrean secara otomatis.
- Setiap pembacaan memiliki `message_id` unik (`DEVICE_ID-epoch-seq`). Server akan mengabaikan duplikat tanpa menambah baris ganda.
- Jika perangkat tidak mengirim data melebihi **3× `SEND_INTERVAL_SECONDS`**, dasbor menandai perangkat **offline**.
