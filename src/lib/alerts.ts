import type { WaterTableStatus } from './waterStatus.ts';

export type AlertLevel = 'melewati_batas' | 'sensor_rusak' | 'offline';
export type AlertCategory = 'lingkungan' | 'teknis';

export function getAlertCategory(level: string): AlertCategory {
  if (level === 'melewati_batas') {
    return 'lingkungan';
  }
  return 'teknis';
}

export type AlertTransition = 'create' | 'resolve' | 'none';
export type TechnicalAlertTransition = 'create' | 'update' | 'resolve' | 'none';

/**
 * Transisi peringatan lingkungan (khusus aturan 40 cm PP No. 57 Tahun 2016):
 * - Hanya membuat peringatan baru saat status berubah ke "Melewati batas"
 *   dan belum ada peringatan aktif.
 * - Menandai selesai saat status kembali ke "Dalam batas".
 * - Saat data kosong ("Tidak dapat dihitung"), tidak membuat/menutup
 *   peringatan lingkungan (ditangani sebagai peringatan teknis sensor rusak).
 */
export function planEnvironmentalAlertTransition(
  hasOpenAlert: boolean,
  nextStatus: WaterTableStatus
): AlertTransition {
  if (nextStatus === 'Melewati batas') {
    return hasOpenAlert ? 'none' : 'create';
  }
  if (nextStatus === 'Dalam batas') {
    return hasOpenAlert ? 'resolve' : 'none';
  }
  return 'none';
}

/**
 * Transisi peringatan teknis (sensor rusak atau perangkat offline) tanpa duplikat.
 */
export function planTechnicalAlertTransition(
  hasOpenAlert: boolean,
  hasIssue: boolean
): TechnicalAlertTransition {
  if (hasIssue) {
    return hasOpenAlert ? 'update' : 'create';
  }
  return hasOpenAlert ? 'resolve' : 'none';
}
