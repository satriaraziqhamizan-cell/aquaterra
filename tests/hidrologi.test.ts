import test from 'node:test';
import assert from 'node:assert/strict';
import {
  geserTanggal,
  hitungDayaSimpan,
  hitungHidrologi,
  hitungLajuSurut,
  hitungSisaHariAman,
  hitungTakar,
  hitungUjiTindakan,
  kebutuhanAirM3PerHa,
  ringkasHarian,
  tanggalWib,
  urutkanPrioritas,
  type DataHarian,
} from '../src/lib/hidrologi.ts';
import { stripBase, withBase } from '../src/lib/basePath.ts';
import { computeWaterTableTrend } from '../src/lib/analytics.ts';
import {
  DEMO_TINDAKAN,
  getDemoDevices,
  getDemoHarian,
  getDemoHistory,
} from '../src/data/demoSimulation.ts';

const deret = (nilai: Array<number | null>, awal = '2026-07-01'): DataHarian[] =>
  nilai.map((mukaAir, i) => ({ tanggal: geserTanggal(awal, i), mukaAir, hujan: 0 }));
const dekat = (a: number | null, b: number, toleransi = 1e-9) =>
  assert.ok(a !== null && Math.abs(a - b) <= toleransi, `${a} seharusnya ${b}`);
const SKENARIO = ['normal', 'awal_kemarau', 'pengeringan', 'pembasahan', 'sensor_rusak'] as const;

test('laju surut Theil-Sen: tahan satu bacaan keliru dan benar saat ada hari kosong', () => {
  dekat(hitungLajuSurut(deret([1, 2, 3, 40, 5, 6, 7])), 1);
  dekat(hitungLajuSurut(deret([10, null, null, 13, 14, 15, 16])), 1);
});

test('contoh esai: 38 cm surut 0,4 = 5 hari; 30 cm surut 3 = 3,3 hari dan didahulukan', () => {
  const a = hitungHidrologi(deret([35.6, 36, 36.4, 36.8, 37.2, 37.6, 38]));
  const b = hitungHidrologi(deret([12, 15, 18, 21, 24, 27, 30]));
  dekat(a.ramal.sisaHari, 5, 1e-6);
  dekat(b.ramal.sisaHari, 10 / 3, 1e-6);
  const urut = urutkanPrioritas([{ n: 'a', hidrologi: a }, { n: 'b', hidrologi: b }]);
  assert.deepEqual(urut.map((x) => x.n), ['b', 'a']);
});

test('uji balik esai (Kartiwa dkk. 2026, Gambar 9): 13, 15, dan 18 Juli 2024', () => {
  const kartiwa = deret(
    [9.1, 10.5, 8.8, 11.7, 14.8, 18.4, 20.3, 22.0, 22.7, 24.2, 25.1, 26.3],
    '2024-07-07'
  );
  const pada = (n: number) => hitungSisaHariAman(kartiwa.slice(0, n));
  dekat(pada(7).sisaHari, 10.1, 0.05);
  dekat(pada(9).sisaHari, 6.7, 0.05);
  assert.equal(pada(9).status, 'Awas');
  dekat(pada(12).lajuSurut, 1.2, 0.005);
  dekat(pada(12).sisaHari, 11.4, 0.05);
  assert.equal(pada(12).status, 'Siaga');
});

test('batas status: 14 hari Siaga, 7 hari Siaga, di bawahnya Awas, > 40 cm Terlewati', () => {
  const lurus = (akhir: number) => deret([6, 5, 4, 3, 2, 1, 0].map((x) => akhir - x));
  assert.equal(hitungSisaHariAman(lurus(25)).status, 'Aman');
  assert.equal(hitungSisaHariAman(lurus(26)).status, 'Siaga');
  assert.equal(hitungSisaHariAman(lurus(33)).status, 'Siaga');
  assert.equal(hitungSisaHariAman(lurus(33.5)).status, 'Awas');
  assert.equal(hitungSisaHariAman(lurus(40)).status, 'Awas');
  assert.equal(hitungSisaHariAman(lurus(40.1)).status, 'Terlewati');
});

test('muka air naik = Aman tanpa angka; data kurang atau sensor null = Tidak dapat dihitung', () => {
  const naik = hitungSisaHariAman(deret([30, 28, 27, 25, 24, 22, 20]));
  assert.equal(naik.status, 'Aman');
  assert.equal(naik.sisaHari, null);
  assert.equal(hitungSisaHariAman(deret([20, 21, 22, 23])).status, 'Tidak dapat dihitung');
  assert.equal(hitungSisaHariAman([]).status, 'Tidak dapat dihitung');
  const rusak = hitungHidrologi(deret([20, 21, 22, 23, 24, 25, 26]), null);
  assert.equal(rusak.ramal.status, 'Tidak dapat dihitung');
  assert.equal(rusak.takar, null);
});

test('data lama yang tersebar tidak dipakai untuk laju surut', () => {
  const jarang = [0, 5, 10, 15, 20, 25, 30].map((h) => ({
    tanggal: geserTanggal('2026-07-01', h),
    mukaAir: 10 + h * 0.5,
    hujan: 0,
  }));
  assert.equal(hitungSisaHariAman(jarang).status, 'Tidak dapat dihitung');
});

test('takar: 55 cm dan Sy 0,15 = 22,5 mm = 225 m3/ha; nol selama dalam batas', () => {
  const t = hitungTakar(55, 1, 0.15);
  dekat(t.kekuranganMm, 22.5, 1e-9);
  dekat(t.m3PerHa, 225, 1e-9);
  dekat(t.m3PerHaProyeksi, 435, 1e-9); // 55 + 14 = 69 cm
  assert.equal(kebutuhanAirM3PerHa(40, 0.15), 0);
  dekat(kebutuhanAirM3PerHa(50, 0.15), 150, 1e-9);
  dekat(kebutuhanAirM3PerHa(50, 0.3), 300, 1e-9);
});

test('daya simpan air: nilai awal 0,15 lalu dipelajari dari >= 3 kejadian hujan', () => {
  assert.deepEqual(hitungDayaSimpan(deret([20, 21, 22, 23])), { sy: 0.15, kejadian: 0, dariData: false });
  // Sy sebenarnya 0,20: hujan 20 mm menaikkan muka air 10 cm, surut harian 1 cm
  const data: DataHarian[] = [];
  let d = 40;
  for (let i = 0; i < 40; i++) {
    const hujan = i > 0 && i % 10 === 0 ? 20 : 0;
    d += 1 - hujan / 2;
    data.push({ tanggal: geserTanggal('2026-05-01', i), mukaAir: d, hujan });
  }
  const s = hitungDayaSimpan(data);
  assert.equal(s.kejadian, 3);
  dekat(s.sy, 0.2, 1e-9);
});

test('uji tindakan: perubahan musim yang sama di kedua titik tidak dihitung sebagai hasil sekat', () => {
  // Titik tindakan 2 -> 1 cm/hari, pembanding 2 -> 1,5 cm/hari, muka air 20 cm saat tindakan
  const buat = (sebelum: number, sesudah: number) =>
    deret(Array.from({ length: 15 }, (_, i) => 20 + (i <= 7 ? (i - 7) * sebelum : (i - 7) * sesudah)));
  const uji = hitungUjiTindakan(buat(2, 1), buat(2, 1.5), geserTanggal('2026-07-01', 7));
  dekat(uji.lajuTanpaTindakan, 1.5, 1e-9);
  dekat(uji.pengaruh, 0.5, 1e-9);
  dekat(uji.hariDiperoleh, 20 / 1 - 20 / 1.5, 1e-9);

  const sama = hitungUjiTindakan(buat(2, 1), buat(2, 1), geserTanggal('2026-07-01', 7));
  dekat(sama.pengaruh, 0, 1e-9);

  const kurang = hitungUjiTindakan(buat(2, 1), buat(2, 1), geserTanggal('2026-07-01', 12));
  assert.equal(kurang.dapatDihitung, false);
});

test('ringkasan harian memakai hari WIB, median muka air, dan jumlah hujan', () => {
  const h = ringkasHarian([
    { recordedAt: '2026-07-01T16:59:00Z', waterTableDepth: 20, rainfall: 1 }, // 23.59 WIB
    { recordedAt: '2026-07-01T17:01:00Z', waterTableDepth: 30, rainfall: 2 }, // 00.01 WIB
    { recordedAt: '2026-07-02T01:00:00Z', waterTableDepth: 31, rainfall: 3 },
    { recordedAt: '2026-07-02T02:00:00Z', waterTableDepth: 99, rainfall: null },
    { recordedAt: '2026-07-03T02:00:00Z', waterTableDepth: null, rainfall: null },
  ]);
  assert.deepEqual(h, [
    { tanggal: '2026-07-01', mukaAir: 20, hujan: 1 },
    { tanggal: '2026-07-02', mukaAir: 31, hujan: 5 },
    { tanggal: '2026-07-03', mukaAir: null, hujan: null },
  ]);
});

test('demo: ujung semua grafik dan data harian sama dengan nilai kartu', () => {
  for (const s of SKENARIO) {
    for (const d of getDemoDevices(s)) {
      for (const r of ['24h', '7d', '30d'] as const) {
        const titik = getDemoHistory(d.deviceId, s, r);
        assert.equal(titik.at(-1)?.waterTableDepth, d.waterTableDepth, `${s} ${d.deviceId} ${r}`);
      }
      assert.equal(getDemoHarian(d.deviceId, s).at(-1)?.mukaAir, d.waterTableDepth);
      const tujuhHari = getDemoHistory(d.deviceId, s, '7d').map((p) => ({
        recordedAt: p.recordedAt,
        value: p.waterTableDepth,
      }));
      if (d.waterTableDepth !== null) {
        assert.equal(computeWaterTableTrend(tujuhHari).enoughData, true);
      }
    }
  }
});

test('demo: hujan 7 hari di kartu sama dengan jumlah di grafik 7 hari dan data harian', () => {
  for (const s of SKENARIO) {
    for (const d of getDemoDevices(s)) {
      if (d.rainfall7d === null || d.waterTableDepth === null) continue;
      const harian = getDemoHarian(d.deviceId, s).slice(-7).reduce((a, x) => a + (x.hujan ?? 0), 0);
      const grafik = getDemoHistory(d.deviceId, s, '7d').reduce((a, x) => a + (x.rainfall ?? 0), 0);
      assert.equal(d.rainfall7dDays, 7);
      dekat(d.rainfall7d, harian, 0.05);
      dekat(grafik, harian, 1);
    }
  }
});

test('demo: Sy yang dipelajari mendekati nilai pembuat simulasi', () => {
  const asli = [0.16, 0.18, 0.14];
  for (const s of SKENARIO) {
    ['GS-JBI-001', 'GS-JBI-002', 'GS-JBI-003'].forEach((id, i) => {
      const { sy, dariData } = hitungDayaSimpan(getDemoHarian(id, s));
      assert.equal(dariData, true);
      dekat(sy, asli[i], 0.02);
    });
  }
});

test('demo Awal kemarau: titik terdalam bukan yang pertama, dan sekat terbaca', () => {
  const s = 'awal_kemarau';
  const daftar = getDemoDevices(s).map((d) => ({
    id: d.deviceId,
    d: d.waterTableDepth!,
    hidrologi: hitungHidrologi(getDemoHarian(d.deviceId, s), d.waterTableDepth),
  }));
  const urut = urutkanPrioritas(daftar);
  const terdalam = [...daftar].sort((a, b) => b.d - a.d)[0];
  assert.notEqual(urut[0].id, terdalam.id);
  assert.deepEqual(urut.map((x) => x.hidrologi.ramal.status), ['Awas', 'Awas', 'Siaga']);

  const uji = hitungUjiTindakan(
    getDemoHarian(DEMO_TINDAKAN.titikTindakan, s),
    getDemoHarian(DEMO_TINDAKAN.titikPembanding, s),
    tanggalWib(new Date(Date.now() - DEMO_TINDAKAN.hariLalu * 24 * 3600 * 1000))
  );
  assert.ok(uji.pengaruh! > 0.3 && uji.hariDiperoleh! > 0);
});

test('alamat GitHub Pages: awalan ditambah dan dilepas dengan benar', () => {
  assert.equal(withBase('/app/peta', '/aquaterra/'), '/aquaterra/app/peta');
  assert.equal(withBase('/', '/aquaterra/'), '/aquaterra/');
  assert.equal(withBase('/masuk', '/'), '/masuk');
  assert.equal(stripBase('/aquaterra/app/peta', '/aquaterra/'), '/app/peta');
  assert.equal(stripBase('/aquaterra/', '/aquaterra/'), '/');
  assert.equal(stripBase('/aquaterra', '/aquaterra/'), '/');
  assert.equal(stripBase('/app/peta', '/'), '/app/peta');
});
