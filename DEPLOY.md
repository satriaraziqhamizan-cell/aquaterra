# Panduan Deploy — GAMBUT-SENTINEL

Panduan langkah demi langkah untuk menjalankan dan meluncurkan **GAMBUT-SENTINEL** (frontend React/Vite + backend Express + PostgreSQL + autentikasi Firebase + unit ESP32).

---

## 1. Prasyarat
- Node.js 20+ dan `npm`
- Database **PostgreSQL** (Cloud SQL for PostgreSQL di lingkungan ini, atau PostgreSQL terkelola seperti Supabase)
- Proyek **Firebase** dengan **Firebase Authentication** aktif (Google Sign-In; aktifkan Email/Password di Firebase Console bila diperlukan)
- Domain ber-**HTTPS** agar ESP32 dapat mengirim data secara terenkripsi ke `POST /api/readings`

---

## 2. Siapkan Database PostgreSQL
Pilih salah satu cara berikut:
- **Melalui Drizzle Kit (rekomendasi):** isi `SQL_HOST`, `SQL_PORT`, `SQL_DB_NAME`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`, `SQL_SSL`, dan (opsional) `SQL_SSL_CA` di `.env`, lalu jalankan:
  ```bash
  npm run db:push
  ```
- **Melalui SQL manual (Cloud SQL / Supabase SQL Editor):** jalankan seluruh isi file `database/schema.sql`.

Tabel yang dibuat: `users`, `devices`, `readings` (termasuk `soil_moisture_adc`), `moisture_calibrations`, `alerts`, `field_verifications`, dan `system_settings`. Untuk database lama yang sudah pernah berjalan sebelumnya, terapkan juga migrasi aman di `database/migrations/` (`001_remove_phri.sql` dan `002_remove_custom_thresholds.sql`).

### Catatan Supabase (Session Pooler)
Saat menggunakan **Supabase**, pakai **Session Pooler** (cocok untuk server Node.js yang persisten dan mendukung IPv4):
1. Di dashboard Supabase, buka **Connect → Session pooler**.
2. Gunakan parameter berikut di `.env` / panel hosting:
   - `SQL_HOST`: host pooler dari Supabase (mis. `aws-0-<region>.pooler.supabase.com`)
   - `SQL_PORT`: `5432`
   - `SQL_DB_NAME`: `postgres`
   - `SQL_USER`: `postgres.<PROJECT-REF>` (ganti `<PROJECT-REF>` dengan ID proyek Supabase Anda; **jangan** hanya `postgres`)
   - `SQL_PASSWORD`: kata sandi database proyek Supabase
   - `SQL_ADMIN_USER`: `postgres.<PROJECT-REF>` (bila menjalankan `npm run db:push`)
   - `SQL_ADMIN_PASSWORD`: kata sandi database proyek Supabase
   - `SQL_SSL`: `true` (TLS aktif dengan verifikasi sertifikat ketat; tidak memakai `rejectUnauthorized: false`)
   - `SQL_SSL_CA`: *(opsional)* isi sertifikat Root CA PEM dari Supabase (**Project Settings → Database → SSL Configuration**) jika server hosting tidak mempercayai rantai CA Supabase secara bawaan. Jika disimpan satu baris, ganti baris baru dengan `\n`.

---

## 3. Konfigurasi Variabel Lingkungan
Salin `.env.example` menjadi `.env` (atau atur langsung di panel *Environment Variables* / *Secret Manager* layanan hosting Anda):

- `APP_URL`: URL HTTPS publik aplikasi (tanpa garis miring di akhir)
- `PORT`: `3000` (atau sesuai port hosting)
- `NODE_ENV`: `production`
- `SQL_HOST`, `SQL_PORT` (default `5432`), `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`
- `SQL_SSL` (`true` untuk Supabase / PostgreSQL ber-TLS, `false` untuk koneksi lokal/internal tanpa TLS)
- `SQL_SSL_CA` *(opsional, isi PEM CA bila diperlukan saat `SQL_SSL=true`)*

Pastikan file `.env` tidak di-commit ke repositori.

---

## 4. Build dan Jalankan Server Produksi
```bash
npm install
npm test
npm run lint
npm run build
NODE_ENV=production npm start
```

Server Express (`server.ts`) otomatis menyajikan file statis hasil build dari `dist/` sekaligus endpoint API `/api/*` di port yang sama.

Cek kesehatan server:
```bash
curl -s https://domain-anda/api/health
```
Respons yang diharapkan: HTTP `200`.

---

## 5. Siapkan Akun Admin Pertama & Perangkat ESP32
1. Buka aplikasi di browser → klik **Masuk / Daftar** → masuk dengan akun Google (atau Email/Password jika provider sudah diaktifkan di Firebase Console).
2. **Pengguna pertama** yang masuk ke database kosong otomatis memperoleh peran **`admin`** dengan status **`disetujui`**. Pengguna berikutnya berstatus **`menunggu`** hingga disetujui admin.
3. Masuk ke menu **Pengaturan** → tambah perangkat baru (mis. `GS-JBI-001`, koordinat Muaro Jambi, interval kirim 300 detik).
4. **Salin `X-Device-Key` yang muncul satu kali** — server hanya menyimpan hash `scrypt`. Jika hilang, gunakan tombol **Rotasi kunci**.

---

## 6. Uji Simulator (Data SIMULASI)
Sebelum memasang unit fisik, uji alur masuk data dan deteksi duplikat/sensor rusak menggunakan simulator:

```bash
API_URL="https://domain-anda/api/readings" \
DEVICE_ID="GS-JBI-001" \
DEVICE_KEY="KUNCI_PERANGKAT_ANDA" \
npx tsx scripts/simulate-device.ts --scenario=pengeringan --days=8 --duplicate-test
```

Semua data dari simulator bertanda `is_simulated: true` dan tampil berlabel **SIMULASI** di layar maupun ekspor CSV/PDF.

---

## 7. Pasang & Kalibrasi Unit ESP32
1. Ikuti **`firmware/esp32/WIRING_DAN_KALIBRASI.md`**, khususnya:
   - **WAJIB** pembagi tegangan `ECHO` JSN-SR04T (`5V → ~3,33V`) sebelum `GPIO18`.
   - Resistor pull-up `4,7 kΩ` untuk DS18B20 pada `GPIO4`.
   - Tinggi pemasangan `SENSOR_HEIGHT_CM` dengan memperhatikan **zona buta minimum ±20–25 cm**.
2. Salin `firmware/esp32/gambut_sentinel/secrets.example.h` menjadi `secrets.h` (diabaikan Git), isi WiFi, URL HTTPS, `DEVICE_ID`, `DEVICE_KEY`, dan `SERVER_ROOT_CA_PEM`.
3. Unggah `gambut_sentinel.ino` melalui Arduino IDE.

---

## 8. Daftar Periksa Keamanan Sebelum Peluncuran
- [ ] `NODE_ENV=production` dan situs berjalan di balik **HTTPS**.
- [ ] Folder `public/` hanya berisi aset gambar publik (`gambut-sentinel-logo.png`, `favicon.png`).
- [ ] Tidak ada file `.env` atau `secrets.h` yang ter-commit ke Git.
- [ ] Provider login yang dipakai sudah aktif dan domain produksi terdaftar di *Authorized domains* Firebase Authentication.
- [ ] `ALLOW_INSECURE_TLS_FOR_DEV` di `secrets.h` tetap `0` (CA TLS terisi).
- [ ] Akun demo/juri selalu memisahkan data simulasi dan tidak menulis ke database asli.
