# GAMBUT-SENTINEL

*Pantau air, jaga gambut.*

Sistem pemantauan hidrologi lahan gambut (studi kasus **Muaro Jambi, Jambi**) berbasis web dan unit sensor **ESP32**.

> **Status pengembangan:** Prototipe penelitian, belum tervalidasi di lapangan. Seluruh **6 tahap pengembangan** aplikasi web, backend, skema database, firmware ESP32, simulator, dan panduan deploy sudah selesai disiapkan.

## Palet & Tipografi
- Hijau hutan: `#15704c` (hover `#0e4a33`)
- Cokelat gambut: `#8a5a2b`
- Latar abu hijau muda: `#f5f8f6`, garis: `#e4ebe7`, teks: `#102019`
- Font: **Plus Jakarta Sans** dan **IBM Plex Mono** (angka sensor)

## Parameter Pemantauan yang Direncanakan
- Kelembapan tanah (`soil_moisture`, `%`)
- Kedalaman muka air tanah (`water_table_depth`, `cm` di bawah permukaan; positif = makin dalam; acuan 40 cm PP 57/2016)
- Suhu tanah (`soil_temperature`, `°C`)
- Curah hujan sejak kiriman sebelumnya (`rainfall`, `mm`)
- Status kedalaman muka air (**PP No. 57 Tahun 2016**): `<= 40 cm` **Dalam batas**, `> 40 cm` **Melewati batas**, kosong/rusak **Tidak dapat dihitung** (bukan skor komposit; *Dalam batas* tidak berarti bebas risiko kebakaran)

Sistem ini **tidak** memutuskan pembukaan atau penutupan sekat kanal secara otomatis.

## Ramal, Takar, dan Uji
Seluruh rumus ada di `src/lib/hidrologi.ts` dan diuji di `tests/hidrologi.test.ts`.
- **Sisa Hari Aman** = `(40 - d) / r`. `d` kedalaman muka air (cm), `r` laju surut (cm/hari) dari median kemiringan Theil-Sen tujuh data harian terakhir, dengan anggapan tidak turun hujan. Status: Aman (> 14 hari atau tidak surut), Siaga (7-14), Awas (< 7), Terlewati (d > 40 cm).
- **Kebutuhan air** = `Sy x (d - 40) x 100` m3/ha. `Sy` dipelajari dari paling sedikit tiga kejadian hujan >= 10 mm; sebelum itu dipakai nilai awal 0,15.
- **Uji sekat** = perubahan laju surut titik bersekat dikurangi perubahan laju surut titik pembanding, tujuh hari sebelum dan sesudah, lalu dinyatakan sebagai hari yang diperoleh.

Server menyediakan data harian lewat `GET /api/hydrology/daily` (60 hari, tidak perlu mengubah skema database). Mode demo punya skenario **Awal kemarau** untuk memperlihatkan ketiganya.

## Menayangkan di GitHub Pages
```bash
npm run build:pages   # hasilnya di folder docs/
```
Unggah folder `docs`, lalu pilih **Settings > Pages > Branch: main, folder: /docs**. Versi ini statis, jadi hanya mode demo yang berjalan. Alamat dasarnya `/aquaterra/`; bila nama repo diganti, ubah `PAGES_BASE` di `vite.config.ts`.

## Dokumentasi Terkait
- Panduan deploy & daftar periksa keamanan: [`DEPLOY.md`](DEPLOY.md)
- Skema SQL PostgreSQL mandiri (Cloud SQL / Supabase): [`database/schema.sql`](database/schema.sql)
- Wiring, pembagi tegangan 5V, & kalibrasi ESP32: [`firmware/esp32/WIRING_DAN_KALIBRASI.md`](firmware/esp32/WIRING_DAN_KALIBRASI.md)

## Aset Visual
- Logo: `public/assets/gambut-sentinel-logo.png` (384×384 PNG, 16 KB)
- Favicon: `public/favicon.png` (64×64 PNG, 3,9 KB)

## Perintah Pengembangan & Simulator
```bash
npm install
npm run db:push
npm run lint
npm run build
npm test
npm run dev

# Uji payload simulator tanpa mengirim ke server (SIMULASI):
npx tsx scripts/simulate-device.ts --scenario=sensor_rusak --count=2 --dry-run

# Kirim data SIMULASI ke server (membutuhkan perangkat & X-Device-Key dari menu Pengaturan):
API_URL="http://localhost:3000/api/readings" DEVICE_ID="GS-JBI-001" DEVICE_KEY="KUNCI_ANDA" \
  npx tsx scripts/simulate-device.ts --scenario=pengeringan --days=8
```

## Tahapan Pengembangan (6 Tahap)
1. **Tahap 1 — Bersih-Bersih** (selesai): hapus dokumen `.md` di `public/`, perbaiki konflik `esbuild`/`vite`, hapus dependensi Gemini yang tidak dipakai, ganti identitas ke GAMBUT-SENTINEL, dan hapus fitur pertanian lama.
2. **Tahap 2 — Tampilan dan Alur** (selesai): splash screen, landing page, login/daftar, halaman tunggu persetujuan, halaman privasi, mode demo juri bertanda `SIMULASI`, dan kerangka dasbor responsif.
3. **Tahap 3 — Backend dan Database** (selesai): server Express (`server.ts`), PostgreSQL (Cloud SQL, skema SQL kompatibel Supabase), tabel `users`, `devices`, `readings`, `alerts`, `field_verifications`, `system_settings`, endpoint `POST /api/readings` ber-hash `X-Device-Key`, deteksi offline `3× interval`, serta login dengan verifikasi peran di server (`admin`, `petugas`, `tamu`).
4. **Tahap 4 — Halaman Dasbor** (selesai): Ringkasan (dengan panel peringatan), Peta (Leaflet), Sensor (grafik 24 jam/7 hari/30 hari + garis acuan 40 cm PP 57/2016), Dasar Perhitungan, Prediksi linear 3 hari, Rekomendasi berbasis aturan, Verifikasi lapangan, Riwayat/Laporan ekspor CSV & PDF (cetak), Panduan, Profil, dan Pengaturan admin.
5. **Tahap 5 — Perangkat ESP32** (selesai): firmware Arduino lengkap (`firmware/esp32/gambut_sentinel/`), file rahasia terpisah (`secrets.example.h`, `secrets.h` masuk `.gitignore`), panduan wiring/pembagi tegangan 5V & kalibrasi (`firmware/esp32/WIRING_DAN_KALIBRASI.md`), serta simulator API bertanda `SIMULASI` (`scripts/simulate-device.ts`).
6. **Tahap 6 — Uji dan Luncurkan** (selesai): uji API nyata, `.env.example` lengkap, `database/schema.sql`, dan `DEPLOY.md`.

## Perbaikan Berbasis Dasar Ilmiah & Regulasi
- **Perbaikan Tahap 1 — Ganti Logika Status** (selesai): seluruh PHRI dihapus (`src/lib/phri.ts`, halaman PHRI, bobot, skor, kategori, migrasi aman `database/migrations/001_remove_phri.sql`), diganti satu fungsi status bersama `src/lib/waterStatus.ts` (`<= 40 cm` Dalam batas, `> 40 cm` Melewati batas, `null` Tidak dapat dihitung) dan halaman **Dasar Perhitungan** (PP No. 57 Tahun 2016 & Wösten dkk. 2008).
- **Perbaikan Tahap 2 — Peringatan dan Rekomendasi** (selesai): pengaturan ambang manual (`waterTableAlertCm`, `moistureLowPct`, `tempHighC`) dan endpoint `/api/settings` serta `/api/admin/settings` dihapus (migrasi aman `database/migrations/002_remove_custom_thresholds.sql`). Peringatan dipisahkan menjadi **Lingkungan** (hanya perubahan status batas 40 cm PP No. 57 Tahun 2016, otomatis selesai saat kembali dalam batas, tidak berubah jika `null`) dan **Teknis** (`sensor_rusak` dan `offline` dengan pencegahan duplikat via `src/lib/alerts.ts`). Rekomendasi disederhanakan hanya mengikuti batas 40 cm, sensor rusak (`null`), atau perangkat offline.
- **Perbaikan Tahap 3 — Data dan Tren** (selesai): total hujan 7 hari selalu disertai cakupan hari (`data X dari 7 hari`), tren muka air dihitung dengan regresi linear dari seluruh titik valid dan hanya muncul jika riwayat ≥ 7 hari (tanpa peringatan), prediksi 3 hari menampilkan jumlah data serta MAE dari uji terhadap 20% data terbaru yang disisihkan, kelembapan menampilkan nilai ADC mentah (`soil_moisture_adc`) & indeks relatif berlabel *belum dikalibrasi untuk gambut* tanpa batas maksimal 100%, ditambahkan tabel & API kalibrasi gravimetri per perangkat (`/api/calibrations`, rumus `(berat basah - berat kering) / berat kering × 100`), dan suhu tanah ditampilkan sebagai data saja.
- **Perbaikan Tahap 5 — Siap Pakai** (selesai): tes otomatis domain (`npm test` / `tests/domain.test.ts`), audit rahasia & kebersihan `public/`, uji API end-to-end (kunci salah, duplikat diabaikan, RBAC, persistensi setelah restart server), serta pembaruan `DEPLOY.md`.

