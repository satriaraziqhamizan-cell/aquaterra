/**
 * Sumber tunggal status kedalaman muka air gambut — GAMBUT-SENTINEL.
 * Dipakai bersama oleh server (Express/DB), dasbor, peta Leaflet, dan mode demo.
 *
 * Aturan berdasarkan batas tinggi muka air lahan gambut fungsi budi daya:
 * - kedalaman <= 40 cm  : "Dalam batas"
 * - kedalaman > 40 cm   : "Melewati batas"
 * - kosong / null / NaN : "Tidak dapat dihitung"
 *
 * Keterbatasan penting:
 * - Status "Dalam batas" TIDAK berarti bebas risiko kebakaran.
 * - Studi Wösten dkk. (2008) dilakukan di Kalimantan Tengah, bukan Jambi.
 */

export const WATER_TABLE_LIMIT_CM = 40;

export type WaterTableStatus =
  | 'Dalam batas'
  | 'Melewati batas'
  | 'Tidak dapat dihitung';

export const WATER_TABLE_REFERENCES = {
  limitCm: WATER_TABLE_LIMIT_CM,
  limitMeters: 0.4,
  regulationTitle: 'PP No. 57 Tahun 2016',
  regulationDetail:
    'Kriteria baku kerusakan ekosistem gambut fungsi budi daya (batas tinggi muka air tanah 0,4 m / 40 cm di bawah permukaan gambut).',
  paperCitation: 'Wösten dkk. (2008)',
  paperUrl: 'https://doi.org/10.1016/j.catena.2007.07.010',
  paperNote:
    'Studi hidrologi dan fungsi lahan gambut dilakukan di Kalimantan Tengah, bukan di Jambi.',
  limitationNote:
    'Status "Dalam batas" tidak berarti bebas risiko kebakaran. Kedalaman muka air hanya salah satu indikator hidrologi di titik ukur.',
} as const;

export function getWaterTableStatus(
  waterTableDepthCm: number | null | undefined
): WaterTableStatus {
  if (
    waterTableDepthCm === null ||
    waterTableDepthCm === undefined ||
    !Number.isFinite(waterTableDepthCm)
  ) {
    return 'Tidak dapat dihitung';
  }
  return waterTableDepthCm <= WATER_TABLE_LIMIT_CM
    ? 'Dalam batas'
    : 'Melewati batas';
}
