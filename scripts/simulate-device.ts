/**
 * Simulator Perangkat ESP32 — GAMBUT-SENTINEL
 *
 * Mengirim payload identik ke endpoint POST /api/readings dengan header X-Device-Key.
 * Semua data dari skrip ini WAJIB ditandai is_simulated: true (label SIMULASI).
 *
 * Contoh penggunaan:
 *   API_URL="http://localhost:3000/api/readings" \
 *   DEVICE_ID="GS-JBI-001" \
 *   DEVICE_KEY="kunci_dari_menu_pengaturan" \
 *   npx tsx scripts/simulate-device.ts --scenario=pengeringan --days=8
 *
 * Opsi:
 *   --scenario=normal|pengeringan|pembasahan|sensor_rusak   (default: normal)
 *   --count=<jumlah>           Jumlah kirim (default: 1, diabaikan jika --days > 0)
 *   --days=<hari>              Kirim riwayat mundur N hari (2 data/hari) untuk uji Prediksi
 *   --interval-sec=<detik>     Jarak waktu antar timestamp (default: 300)
 *   --duplicate-test           Kirim ulang message_id terakhir untuk menguji idempotensi
 *   --dry-run                  Tampilkan payload JSON saja tanpa mengirim ke server
 */

type Scenario = 'normal' | 'pengeringan' | 'pembasahan' | 'sensor_rusak';

interface ReadingPayload {
  message_id: string;
  device_id: string;
  timestamp: string;
  soil_moisture: number | null;
  soil_moisture_adc: number | null;
  water_table_depth: number | null;
  soil_temperature: number | null;
  rainfall: number | null;
  is_simulated: true;
}

function getArg(name: string): string | undefined {
  const prefix = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function simulateAdc(pct: number | null): number | null {
  if (pct === null) return null;
  return Math.round(3200 - (Math.max(0, Math.min(100, pct)) / 100) * (3200 - 1400));
}

function buildPayload(
  deviceId: string,
  scenario: Scenario,
  index: number,
  total: number,
  timestampIso: string
): ReadingPayload {
  const frac = total <= 1 ? 1 : index / (total - 1);
  const wave = Math.sin(index * 0.85);
  const epochTag = Math.floor(Date.parse(timestampIso) / 1000);
  const messageId = `SIM-${deviceId}-${epochTag}-${index}`;

  if (scenario === 'sensor_rusak') {
    const moist = index % 2 === 0 ? null : round1(58 + wave * 3);
    return {
      message_id: messageId,
      device_id: deviceId,
      timestamp: timestampIso,
      soil_moisture: moist,
      soil_moisture_adc: simulateAdc(moist),
      water_table_depth: index === total - 1 || index % 3 === 0 ? null : round1(35 + wave * 4),
      soil_temperature: index % 4 === 0 ? null : round1(28.5 + wave * 1.2),
      rainfall: index % 3 === 0 ? null : 0,
      is_simulated: true,
    };
  }

  if (scenario === 'pengeringan') {
    const moist = round1(Math.max(18, 62 - frac * 26 + wave * 1.8));
    return {
      message_id: messageId,
      device_id: deviceId,
      timestamp: timestampIso,
      soil_moisture: moist,
      soil_moisture_adc: simulateAdc(moist),
      water_table_depth: round1(Math.min(110, 26 + frac * 34 + wave * 1.5)),
      soil_temperature: round1(28.2 + frac * 4.5 + wave * 0.7),
      rainfall: index % 8 === 0 ? 0.4 : 0,
      is_simulated: true,
    };
  }

  if (scenario === 'pembasahan') {
    const moist = round1(Math.min(95, 70 + frac * 18 + wave * 1.4));
    return {
      message_id: messageId,
      device_id: deviceId,
      timestamp: timestampIso,
      soil_moisture: moist,
      soil_moisture_adc: simulateAdc(moist),
      water_table_depth: round1(Math.max(2, 24 - frac * 17 + wave * 1.1)),
      soil_temperature: round1(27.5 - frac * 1.8 + wave * 0.5),
      rainfall: round1(Math.max(0.2, 4.5 + wave * 3.8)),
      is_simulated: true,
    };
  }

  // normal
  const moist = round1(71 + wave * 3.2);
  return {
    message_id: messageId,
    device_id: deviceId,
    timestamp: timestampIso,
    soil_moisture: moist,
    soil_moisture_adc: simulateAdc(moist),
    water_table_depth: round1(23 + wave * 3.5),
    soil_temperature: round1(27.9 + wave * 0.9),
    rainfall: index % 3 === 0 ? round1(Math.max(0, 1.4 + wave * 1.2)) : 0,
    is_simulated: true,
  };
}

async function sendPayload(
  apiUrl: string,
  deviceKey: string,
  payload: ReadingPayload
): Promise<void> {
  const res = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Device-Key': deviceKey,
    },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${text}`);
  }
  console.log(`[OK ${res.status}] ${payload.message_id} -> ${text}`);
}

async function main() {
  const dryRun = hasFlag('dry-run');
  const duplicateTest = hasFlag('duplicate-test');
  const scenarioRaw = (getArg('scenario') ?? 'normal') as Scenario;
  const validScenarios: Scenario[] = ['normal', 'pengeringan', 'pembasahan', 'sensor_rusak'];
  if (!validScenarios.includes(scenarioRaw)) {
    console.error(`Skenario tidak valid: "${scenarioRaw}". Pilih: ${validScenarios.join(', ')}`);
    process.exit(1);
  }

  const apiUrl = process.env.API_URL?.trim() || 'http://localhost:3000/api/readings';
  const deviceId = process.env.DEVICE_ID?.trim() || 'GS-JBI-001';
  const deviceKey = process.env.DEVICE_KEY?.trim() || '';

  if (!dryRun && !deviceKey) {
    console.error(
      'DEVICE_KEY wajib diisi melalui environment variable saat mengirim ke server.\n' +
        'Atau tambahkan --dry-run untuk sekadar melihat payload JSON SIMULASI.'
    );
    process.exit(1);
  }

  const days = Number(getArg('days') ?? '0');
  const count = days > 0 ? Math.max(2, Math.floor(days) * 2) : Math.max(1, Number(getArg('count') ?? '1'));
  const intervalSec = days > 0 ? 12 * 3600 : Math.max(10, Number(getArg('interval-sec') ?? '300'));

  const nowMs = Date.now();
  const payloads: ReadingPayload[] = [];
  for (let i = 0; i < count; i++) {
    const offsetSec = (count - 1 - i) * intervalSec;
    const tsIso = new Date(nowMs - offsetSec * 1000).toISOString();
    payloads.push(buildPayload(deviceId, scenarioRaw, i, count, tsIso));
  }

  console.log(
    `[SIMULASI] Skenario=${scenarioRaw} | Device=${deviceId} | Jumlah=${payloads.length} | DryRun=${dryRun}`
  );

  for (const p of payloads) {
    if (dryRun) {
      console.log(JSON.stringify(p));
    } else {
      await sendPayload(apiUrl, deviceKey, p);
    }
  }

  if (duplicateTest && payloads.length > 0) {
    const last = payloads[payloads.length - 1];
    console.log(`[SIMULASI] Menguji duplikat message_id=${last.message_id} ...`);
    if (dryRun) {
      console.log(JSON.stringify(last));
    } else {
      await sendPayload(apiUrl, deviceKey, last);
    }
  }
}

main().catch((err) => {
  console.error('Simulator gagal:', err instanceof Error ? err.message : err);
  process.exit(1);
});
