#pragma once

/**
 * CONTOH KONFIGURASI RAHASIA — GAMBUT-SENTINEL ESP32
 *
 * Langkah pakai:
 * 1. Salin file ini menjadi "secrets.h" di folder yang sama.
 * 2. Isi WiFi, alamat API HTTPS, DEVICE_ID, dan X-Device-Key dari menu Pengaturan admin.
 * 3. File "secrets.h" SUDAH masuk .gitignore — JANGAN pernah di-commit ke Git
 *    atau ditaruh di folder public/ atau kode frontend.
 */

#define WIFI_SSID "NAMA_WIFI_LAPANGAN"
#define WIFI_PASSWORD "KATA_SANDI_WIFI"

// Wajib gunakan HTTPS di produksi (contoh: https://domain-anda.run.app/api/readings)
#define API_ENDPOINT_URL "https://GANTI_DENGAN_DOMAIN_ANDA/api/readings"

// ID perangkat sesuai yang didaftarkan admin di database
#define DEVICE_ID "GS-JBI-001"

// Kunci unik per perangkat (tampil sekali saat perangkat dibuat/dirotasi di menu Pengaturan)
#define DEVICE_KEY "GANTI_DENGAN_DEVICE_KEY_UNIK"

// Interval kirim data dalam detik (default 300 = 5 menit; offline jika > 3x interval)
#define SEND_INTERVAL_SECONDS 300

/**
 * Sertifikat Root CA server (format PEM) untuk verifikasi TLS HTTPS.
 * Isi dengan Root CA dari domain API Anda (mis. GlobalSign / ISRG Root X1 Let's Encrypt).
 * Jika dibiarkan kosong, gunakan ALLOW_INSECURE_TLS_FOR_DEV hanya untuk uji lokal terbatas.
 */
#define SERVER_ROOT_CA_PEM ""

// Biarkan 0 untuk produksi. Set ke 1 HANYA saat uji laboratorium sementara jika CA belum dipasang.
#define ALLOW_INSECURE_TLS_FOR_DEV 0
