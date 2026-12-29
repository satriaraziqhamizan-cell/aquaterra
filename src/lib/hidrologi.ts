/**
 * Tiga hitungan inti GAMBUT-SENTINEL: Ramal, Takar, dan Uji.
 *
 * - Ramal : Sisa Hari Aman = (40 - d) / r
 * - Takar : kebutuhan air  = Sy x (d - 40) x 100 (m3 per hektare)
 * - Uji   : perubahan laju surut titik tindakan dikurangi perubahan pada titik pembanding
 *
 * d  = kedalaman muka air (cm di bawah permukaan; positif = makin dalam)
 * r  = laju surut (cm/hari; positif = muka air makin dalam)
 * Sy = daya simpan air gambut (specific yield, tanpa satuan)
 *
 * Seluruh angka adalah perkiraan dari data titik ukur dan belum tervalidasi di lapangan.
 */
import { roundTo } from './analytics.ts';
import { WATER_TABLE_LIMIT_CM } from './waterStatus.ts';

const DAY_MS = 24 * 3600 * 1000;
const WIB_OFFSET_MS = 7 * 3600 * 1000; // Asia/Jakarta (UTC+7)

export const HIDROLOGI = {
  batasCm: WATER_TABLE_LIMIT_CM,
  jumlahHari: 7, // data harian terakhir untuk laju surut
  minHari: 5, // jumlah data harian paling sedikit
  maksRentangHari: 10, // tujuh data harian tidak boleh tersebar lebih dari ini
  hariAwas: 7,
  hariSiaga: 14, // mengikuti jeda ukur manual Permen LHK P.15/2017
  lajuDatar: 0.02, // cm/hari; di bawah ini muka air dianggap tidak surut
  syAwal: 0.15,
  minKejadianHujan: 3,
  hujanKejadianMm: 10,
  hariProyeksi: 14,
} as const;

export type StatusSisaHari =
  | 'Aman'
  | 'Siaga'
  | 'Awas'
  | 'Terlewati'
  | 'Tidak dapat dihitung';

/** Satu nilai per hari (hari kalender WIB). */
export interface DataHarian {
  tanggal: string; // YYYY-MM-DD
  mukaAir: number | null; // cm, median harian
  hujan: number | null; // mm, jumlah harian
}

export interface HasilRamal {
  status: StatusSisaHari;
  kedalaman: number | null; // d
  lajuSurut: number | null; // r
  sisaHari: number | null; // null bila tidak surut atau tidak dapat dihitung
  rentangHari: [number, number | null] | null; // dari sebaran kemiringan 10%-90%
  jumlahData: number;
  tanggalTerakhir: string | null;
  keterangan: string;
}

export interface HasilDayaSimpan {
  sy: number;
  kejadian: number;
  dariData: boolean;
}

export interface HasilTakar {
  kekuranganMm: number;
  m3PerHa: number;
  m3PerHaProyeksi: number | null; // bila tetap tanpa hujan selama hariProyeksi
}

export interface RingkasanHidrologi {
  ramal: HasilRamal;
  dayaSimpan: HasilDayaSimpan;
  takar: HasilTakar | null;
}

export interface HasilUji {
  dapatDihitung: boolean;
  alasan: string;
  lajuTindakan: { sebelum: number | null; sesudah: number | null };
  lajuPembanding: { sebelum: number | null; sesudah: number | null };
  lajuTanpaTindakan: number | null;
  pengaruh: number | null; // cm/hari; positif = surut lebih lambat berkat tindakan
  hariDiperoleh: number | null;
  hujanSesudah: { tindakan: number; pembanding: number };
}

/** Nomor hari sejak epoch, supaya jarak antar tanggal dihitung benar walau ada hari kosong. */
function nomorHari(tanggal: string): number {
  return Math.round(Date.parse(`${tanggal}T00:00:00Z`) / DAY_MS);
}

export function geserTanggal(tanggal: string, hari: number): string {
  return new Date((nomorHari(tanggal) + hari) * DAY_MS).toISOString().slice(0, 10);
}

export function tanggalWib(waktu: string | Date): string {
  const ms = waktu instanceof Date ? waktu.getTime() : Date.parse(waktu);
  return new Date(ms + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

function kuantil(nilai: number[], q: number): number {
  const s = [...nilai].sort((a, b) => a - b);
  const i = (s.length - 1) * q;
  const k = Math.floor(i);
  return s[k] + (s[Math.min(k + 1, s.length - 1)] - s[k]) * (i - k);
}

/** Meringkas bacaan mentah menjadi satu nilai per hari: median muka air dan jumlah hujan. */
export function ringkasHarian(
  bacaan: Array<{
    recordedAt: string | Date;
    waterTableDepth: number | null;
    rainfall: number | null;
  }>
): DataHarian[] {
  const perHari = new Map<string, { air: number[]; hujan: number[] }>();
  for (const b of bacaan) {
    const ms = b.recordedAt instanceof Date ? b.recordedAt.getTime() : Date.parse(b.recordedAt);
    if (Number.isNaN(ms)) continue;
    const kunci = tanggalWib(new Date(ms));
    const isi = perHari.get(kunci) ?? { air: [], hujan: [] };
    if (b.waterTableDepth !== null && Number.isFinite(b.waterTableDepth)) {
      isi.air.push(b.waterTableDepth);
    }
    if (b.rainfall !== null && Number.isFinite(b.rainfall)) isi.hujan.push(b.rainfall);
    perHari.set(kunci, isi);
  }
  return [...perHari.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([tanggal, isi]) => ({
      tanggal,
      mukaAir: isi.air.length ? kuantil(isi.air, 0.5) : null,
      hujan: isi.hujan.length ? isi.hujan.reduce((a, b) => a + b, 0) : null,
    }));
}

interface TitikHari {
  hari: number;
  nilai: number;
}

function titikSah(data: DataHarian[]): TitikHari[] {
  return data
    .filter((x): x is DataHarian & { mukaAir: number } => x.mukaAir !== null && Number.isFinite(x.mukaAir))
    .map((x) => ({ hari: nomorHari(x.tanggal), nilai: x.mukaAir }))
    .sort((a, b) => a.hari - b.hari);
}

function kemiringanPasangan(titik: TitikHari[]): number[] {
  const hasil: number[] = [];
  for (let i = 0; i < titik.length; i++) {
    for (let j = i + 1; j < titik.length; j++) {
      const jarak = titik[j].hari - titik[i].hari;
      if (jarak > 0) hasil.push((titik[j].nilai - titik[i].nilai) / jarak);
    }
  }
  return hasil;
}

/** Laju surut (cm/hari): median kemiringan seluruh pasangan hari (Theil-Sen). */
export function hitungLajuSurut(data: DataHarian[]): number | null {
  const s = kemiringanPasangan(titikSah(data));
  return s.length ? kuantil(s, 0.5) : null;
}

/**
 * RAMAL. Sisa hari sebelum muka air melewati 40 cm, dengan anggapan tidak turun hujan.
 * `kedalamanTerbaru` adalah bacaan terakhir di kartu; null berarti sensor rusak,
 * sehingga hasilnya "Tidak dapat dihitung" (tidak memakai nilai lama diam-diam).
 */
export function hitungSisaHariAman(
  data: DataHarian[],
  kedalamanTerbaru?: number | null
): HasilRamal {
  const semua = titikSah(data);
  const akhir = semua[semua.length - 1];
  const titik = akhir
    ? semua
        .slice(-HIDROLOGI.jumlahHari)
        .filter((t) => akhir.hari - t.hari < HIDROLOGI.maksRentangHari)
    : [];
  const d = kedalamanTerbaru === undefined ? (akhir?.nilai ?? null) : kedalamanTerbaru;
  const dasar = {
    kedalaman: d,
    lajuSurut: null,
    sisaHari: null,
    rentangHari: null,
    jumlahData: titik.length,
    tanggalTerakhir: akhir ? new Date(akhir.hari * DAY_MS).toISOString().slice(0, 10) : null,
  };

  if (d === null || !Number.isFinite(d)) {
    return {
      ...dasar,
      kedalaman: null,
      status: 'Tidak dapat dihitung',
      keterangan: 'Bacaan muka air terakhir kosong.',
    };
  }

  const cukup = titik.length >= HIDROLOGI.minHari;
  const s = cukup ? kemiringanPasangan(titik) : [];
  const r = cukup ? kuantil(s, 0.5) : null;

  if (d > HIDROLOGI.batasCm) {
    return {
      ...dasar,
      lajuSurut: r,
      sisaHari: 0,
      status: 'Terlewati',
      keterangan: `Muka air sudah melewati batas ${HIDROLOGI.batasCm} cm.`,
    };
  }
  if (r === null) {
    return {
      ...dasar,
      status: 'Tidak dapat dihitung',
      keterangan: `Perlu paling sedikit ${HIDROLOGI.minHari} data harian (tersedia ${titik.length}).`,
    };
  }
  if (r <= HIDROLOGI.lajuDatar) {
    return {
      ...dasar,
      lajuSurut: r,
      status: 'Aman',
      keterangan: 'Muka air tidak sedang surut.',
    };
  }

  const jarak = HIDROLOGI.batasCm - d;
  const sisaHari = jarak / r;
  const lambat = kuantil(s, 0.1);
  return {
    ...dasar,
    lajuSurut: r,
    sisaHari,
    rentangHari: [
      jarak / kuantil(s, 0.9),
      lambat > HIDROLOGI.lajuDatar ? jarak / lambat : null,
    ],
    status:
      sisaHari > HIDROLOGI.hariSiaga
        ? 'Aman'
        : sisaHari >= HIDROLOGI.hariAwas
          ? 'Siaga'
          : 'Awas',
    keterangan: 'Dengan anggapan tidak turun hujan.',
  };
}

/**
 * Daya simpan air (Sy) dipelajari dari kejadian hujan:
 * Sy = tebal hujan / (kenaikan muka air + surut harian biasa), median beberapa kejadian.
 * Memakai nilai awal 0,15 sampai tersedia tiga kejadian hujan yang layak.
 */
export function hitungDayaSimpan(data: DataHarian[]): HasilDayaSimpan {
  const urut = [...data].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const berurutan = (i: number) =>
    i > 0 && nomorHari(urut[i].tanggal) - nomorHari(urut[i - 1].tanggal) === 1;
  const nilai: number[] = [];

  for (let i = 1; i < urut.length; i++) {
    const kini = urut[i];
    const lalu = urut[i - 1];
    if (!berurutan(i) || kini.mukaAir === null || lalu.mukaAir === null) continue;
    if (kini.hujan === null || kini.hujan < HIDROLOGI.hujanKejadianMm) continue;

    const surutKering: number[] = [];
    for (let k = Math.max(1, i - 21); k < i; k++) {
      const a = urut[k - 1].mukaAir;
      const b = urut[k].mukaAir;
      if (berurutan(k) && a !== null && b !== null && (urut[k].hujan ?? 0) < 1) {
        surutKering.push(b - a);
      }
    }
    const surutBiasa = surutKering.length >= 3 ? Math.max(0, kuantil(surutKering, 0.5)) : 0;
    const naikMm = (lalu.mukaAir - kini.mukaAir + surutBiasa) * 10;
    if (naikMm < 10) continue;
    const sy = kini.hujan / naikMm;
    if (sy >= 0.05 && sy <= 0.5) nilai.push(sy);
  }

  return nilai.length >= HIDROLOGI.minKejadianHujan
    ? { sy: kuantil(nilai, 0.5), kejadian: nilai.length, dariData: true }
    : { sy: HIDROLOGI.syAwal, kejadian: nilai.length, dariData: false };
}

/** Kebutuhan air (m3 per hektare) untuk mengembalikan muka air ke 40 cm. 1 mm = 10 m3/ha. */
export function kebutuhanAirM3PerHa(kedalamanCm: number, sy: number): number {
  return Math.max(0, kedalamanCm - HIDROLOGI.batasCm) * sy * 100;
}

/** TAKAR. Kebutuhan minimum saat ini dan bila tetap tanpa hujan selama 14 hari. */
export function hitungTakar(
  kedalamanCm: number,
  lajuSurut: number | null,
  sy: number
): HasilTakar {
  const m3PerHa = kebutuhanAirM3PerHa(kedalamanCm, sy);
  return {
    kekuranganMm: m3PerHa / 10,
    m3PerHa,
    m3PerHaProyeksi:
      lajuSurut === null
        ? null
        : kebutuhanAirM3PerHa(
            kedalamanCm + Math.max(0, lajuSurut) * HIDROLOGI.hariProyeksi,
            sy
          ),
  };
}

export function hitungHidrologi(
  data: DataHarian[],
  kedalamanTerbaru?: number | null
): RingkasanHidrologi {
  const ramal = hitungSisaHariAman(data, kedalamanTerbaru);
  const dayaSimpan = hitungDayaSimpan(data);
  return {
    ramal,
    dayaSimpan,
    takar:
      ramal.kedalaman === null
        ? null
        : hitungTakar(ramal.kedalaman, ramal.lajuSurut, dayaSimpan.sy),
  };
}

/**
 * UJI. Membandingkan perubahan laju surut titik tindakan (mis. bersekat) dengan
 * titik pembanding serupa tanpa tindakan, memakai tujuh hari sebelum dan sesudah.
 */
export function hitungUjiTindakan(
  tindakan: DataHarian[],
  pembanding: DataHarian[],
  tanggalTindakan: string
): HasilUji {
  const n = HIDROLOGI.jumlahHari;
  const potong = (data: DataHarian[], dari: number, sampai: number) => {
    const awal = geserTanggal(tanggalTindakan, dari);
    const akhir = geserTanggal(tanggalTindakan, sampai);
    return data.filter((x) => x.tanggal >= awal && x.tanggal <= akhir);
  };
  const laju = (data: DataHarian[]) =>
    titikSah(data).length >= HIDROLOGI.minHari ? hitungLajuSurut(data) : null;
  const jumlahHujan = (data: DataHarian[]) =>
    roundTo(data.reduce((a, x) => a + (x.hujan ?? 0), 0), 1);

  const tSesudah = potong(tindakan, 1, n);
  const pSesudah = potong(pembanding, 1, n);
  const lajuTindakan = { sebelum: laju(potong(tindakan, -n, -1)), sesudah: laju(tSesudah) };
  const lajuPembanding = { sebelum: laju(potong(pembanding, -n, -1)), sesudah: laju(pSesudah) };
  const dasar = {
    lajuTindakan,
    lajuPembanding,
    lajuTanpaTindakan: null,
    pengaruh: null,
    hariDiperoleh: null,
    hujanSesudah: { tindakan: jumlahHujan(tSesudah), pembanding: jumlahHujan(pSesudah) },
  };

  if (
    lajuTindakan.sebelum === null ||
    lajuTindakan.sesudah === null ||
    lajuPembanding.sebelum === null ||
    lajuPembanding.sesudah === null
  ) {
    return {
      ...dasar,
      dapatDihitung: false,
      alasan: `Perlu paling sedikit ${HIDROLOGI.minHari} data harian pada ${n} hari sebelum dan ${n} hari sesudah tindakan, di kedua titik.`,
    };
  }

  const lajuTanpaTindakan =
    lajuTindakan.sebelum + (lajuPembanding.sesudah - lajuPembanding.sebelum);
  const pengaruh = lajuTanpaTindakan - lajuTindakan.sesudah;
  const saatTindakan = tindakan.find((x) => x.tanggal === tanggalTindakan)?.mukaAir ?? null;
  const jarak = saatTindakan === null ? null : HIDROLOGI.batasCm - saatTindakan;
  const hariDiperoleh =
    jarak !== null &&
    jarak > 0 &&
    lajuTanpaTindakan > HIDROLOGI.lajuDatar &&
    lajuTindakan.sesudah > HIDROLOGI.lajuDatar
      ? jarak / lajuTindakan.sesudah - jarak / lajuTanpaTindakan
      : null;

  return {
    ...dasar,
    dapatDihitung: true,
    alasan:
      hariDiperoleh !== null
        ? ''
        : 'Hari yang diperoleh hanya dihitung bila muka air masih di atas batas 40 cm saat tindakan dan sedang surut.',
    lajuTanpaTindakan,
    pengaruh,
    hariDiperoleh,
  };
}

const URUTAN_STATUS: StatusSisaHari[] = [
  'Terlewati',
  'Awas',
  'Siaga',
  'Aman',
  'Tidak dapat dihitung',
];

/** Urutan prioritas: status, sisa hari terpendek, lalu kebutuhan air terbesar. */
export function urutkanPrioritas<T extends { hidrologi: RingkasanHidrologi }>(daftar: T[]): T[] {
  return [...daftar].sort((a, b) => {
    const x = a.hidrologi;
    const y = b.hidrologi;
    return (
      URUTAN_STATUS.indexOf(x.ramal.status) - URUTAN_STATUS.indexOf(y.ramal.status) ||
      (x.ramal.sisaHari ?? 9999) - (y.ramal.sisaHari ?? 9999) ||
      (y.takar?.m3PerHa ?? 0) - (x.takar?.m3PerHa ?? 0) ||
      (y.takar?.m3PerHaProyeksi ?? 0) - (x.takar?.m3PerHaProyeksi ?? 0)
    );
  });
}

export function teksSisaHari(r: HasilRamal): string {
  if (r.status === 'Tidak dapat dihitung') return '—';
  if (r.status === 'Terlewati') return '0 hari';
  if (r.sisaHari === null) return 'Tidak surut';
  return r.sisaHari > 60 ? '> 60 hari' : `${r.sisaHari.toFixed(1)} hari`;
}
