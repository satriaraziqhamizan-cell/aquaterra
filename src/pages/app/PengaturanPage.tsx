import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Check, KeyRound, Lock, Plus, RefreshCw } from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { WATER_TABLE_REFERENCES } from '../../lib/waterStatus';
import {
  AuthUserProfile,
  DemoDeviceReading,
  ROLE_LABELS,
  UserRole,
  UserStatus,
} from '../../types';

interface PengaturanPageProps {
  mode: 'demo' | 'auth';
  role: UserRole;
  devices: DemoDeviceReading[];
  onDevicesChanged?: () => void;
}

export default function PengaturanPage({
  mode,
  role,
  devices,
  onDevicesChanged,
}: PengaturanPageProps) {
  const [users, setUsers] = useState<AuthUserProfile[]>([]);
  const [loading, setLoading] = useState(mode === 'auth');
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [oneTimeKey, setOneTimeKey] = useState<{
    deviceId: string;
    key: string;
  } | null>(null);

  // Add device form
  const [devId, setDevId] = useState('');
  const [devName, setDevName] = useState('');
  const [devVillage, setDevVillage] = useState('Kumpeh, Muaro Jambi');
  const [devLat, setDevLat] = useState('-1.491');
  const [devLng, setDevLng] = useState('103.854');
  const [devInterval, setDevInterval] = useState('300');

  const loadAdminData = useCallback(async () => {
    if (mode !== 'auth' || role !== 'admin') return;
    setLoading(true);
    setError(null);
    try {
      const uRes = await authFetch('/api/admin/users');
      const uData = await uRes.json();
      if (!uRes.ok) throw new Error(uData.error ?? 'Gagal memuat daftar akun.');
      setUsers(uData.users as AuthUserProfile[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat pengaturan.');
    } finally {
      setLoading(false);
    }
  }, [mode, role]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  if (role !== 'admin') {
    return (
      <section className="rounded-2xl border border-[#e4ebe7] bg-white p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#faf6f1] text-[#8a5a2b]">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-[#102019]">
          Akses dibatasi untuk Admin
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#435a52]">
          Peran Anda saat ini adalah <strong>{ROLE_LABELS[role]}</strong>. Pengaturan
          akun, perangkat, kunci, dan pengaturan sistem hanya dapat diubah oleh Admin.
        </p>
      </section>
    );
  }

  const handleUpdateUser = async (
    id: number,
    patch: { role?: UserRole; status?: UserStatus }
  ) => {
    setError(null);
    setFeedback(null);
    if (mode === 'demo') {
      setFeedback('Mode demo SIMULASI: perubahan akun tidak disimpan ke database.');
      return;
    }
    try {
      const res = await authFetch(`/api/admin/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Gagal memperbarui akun.');
      setFeedback('Status/peran akun berhasil diperbarui.');
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui akun.');
    }
  };

  const handleAddDevice = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    if (mode === 'demo') {
      setFeedback('Mode demo SIMULASI: penambahan perangkat tidak disimpan ke database.');
      return;
    }
    try {
      const res = await authFetch('/api/admin/devices', {
        method: 'POST',
        body: JSON.stringify({
          device_id: devId.trim(),
          name: devName.trim(),
          village: devVillage.trim(),
          latitude: Number(devLat),
          longitude: Number(devLng),
          interval_seconds: Number(devInterval),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Gagal menambah perangkat.');
      setOneTimeKey({ deviceId: data.device.deviceId, key: data.device_key_once });
      setDevId('');
      setDevName('');
      setFeedback(`Perangkat ${data.device.deviceId} berhasil dibuat.`);
      onDevicesChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah perangkat.');
    }
  };

  const handleRotateKey = async (deviceId: string) => {
    setError(null);
    setFeedback(null);
    if (mode === 'demo') {
      setFeedback('Mode demo SIMULASI: rotasi kunci tidak menyentuh database asli.');
      return;
    }
    try {
      const res = await authFetch(
        `/api/admin/devices/${encodeURIComponent(deviceId)}/rotate-key`,
        { method: 'POST' }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Gagal merotasi kunci.');
      setOneTimeKey({ deviceId, key: data.device_key_once });
      setFeedback(`Kunci baru untuk ${deviceId} berhasil dibuat.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal merotasi kunci.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#102019]">
          Pengaturan Admin {mode === 'demo' ? '(SIMULASI)' : ''}
        </h1>
        <p className="mt-1 text-sm text-[#435a52]">
          Persetujuan akun, manajemen perangkat ESP32, kunci X-Device-Key, dan
          interval pengiriman.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#b91c1c]/25 bg-[#fef2f2] px-4 py-3 text-sm text-[#991b1b]"
        >
          {error}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#15704c]/25 bg-[#eff6f2] px-4 py-3 text-sm font-medium text-[#0e4a33]"
        >
          <Check className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {oneTimeKey && (
        <section className="rounded-2xl border border-[#8a5a2b]/35 bg-[#faf6f1] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#102019]">
            <KeyRound className="h-4 w-4 text-[#8a5a2b]" />
            <span>X-Device-Key untuk {oneTimeKey.deviceId} (tampil sekali)</span>
          </div>
          <p className="mt-2 rounded-lg bg-white px-3 py-2 font-mono text-xs text-[#102019] break-all border border-[#e4ebe7]">
            {oneTimeKey.key}
          </p>
          <p className="mt-2 text-xs text-[#5c3d1e]">
            Simpan kunci ini di file rahasia ESP32. Server hanya menyimpan hash acaknya
            dan tidak dapat menampilkannya kembali.
          </p>
        </section>
      )}

      {/* Account approval */}
      <section className="overflow-hidden rounded-2xl border border-[#e4ebe7] bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-[#e4ebe7] px-6 py-4">
          <h2 className="text-base font-semibold text-[#102019]">
            Persetujuan &amp; Peran Akun
          </h2>
          {mode === 'auth' && (
            <button
              type="button"
              onClick={() => void loadAdminData()}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[#15704c]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Muat ulang
            </button>
          )}
        </div>

        {mode === 'demo' ? (
          <p className="px-6 py-5 text-sm text-[#647b73]">
            Pada mode demo SIMULASI, daftar akun asli disembunyikan. Masuk dengan akun
            Admin untuk menyetujui pendaftar baru.
          </p>
        ) : loading ? (
          <div className="h-24 animate-pulse bg-[#f5f8f6]" />
        ) : users.length === 0 ? (
          <p className="px-6 py-5 text-sm text-[#647b73]">Belum ada akun terdaftar.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e4ebe7] bg-[#f5f8f6] font-medium text-[#435a52]">
                  <th className="px-6 py-3">Akun</th>
                  <th className="px-4 py-3">Peran</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eff4f1]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-6 py-3">
                      <div className="font-semibold text-[#102019]">
                        {u.displayName ?? u.email}
                      </div>
                      <div className="text-[#647b73]">{u.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Peran untuk ${u.email}`}
                        value={u.role}
                        onChange={(e) =>
                          void handleUpdateUser(u.id, {
                            role: e.target.value as UserRole,
                          })
                        }
                        className="min-h-[36px] rounded-lg border border-[#e4ebe7] bg-white px-2 text-xs"
                      >
                        <option value="admin">Admin</option>
                        <option value="petugas">Petugas Lapangan</option>
                        <option value="tamu">Tamu / Masyarakat</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#435a52]">
                      {u.status}
                    </td>
                    <td className="px-6 py-3 text-right">
                      <div className="inline-flex gap-2">
                        {u.status !== 'disetujui' && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleUpdateUser(u.id, { status: 'disetujui' })
                            }
                            className="min-h-[36px] rounded-lg bg-[#15704c] px-3 text-xs font-semibold text-white hover:bg-[#0e4a33]"
                          >
                            Setujui
                          </button>
                        )}
                        {u.status !== 'ditolak' && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleUpdateUser(u.id, { status: 'ditolak' })
                            }
                            className="min-h-[36px] rounded-lg border border-[#e4ebe7] px-3 text-xs font-semibold text-[#b91c1c] hover:bg-[#fef2f2]"
                          >
                            Tolak
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Devices & X-Device-Key rotation */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
          <h2 className="border-b border-[#e4ebe7] pb-3 text-base font-semibold text-[#102019]">
            Tambah Perangkat ESP32
          </h2>
          <form onSubmit={handleAddDevice} className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="dev-id"
                  className="block text-xs font-medium text-[#435a52]"
                >
                  ID Perangkat
                </label>
                <input
                  id="dev-id"
                  required
                  placeholder="GS-JBI-001"
                  value={devId}
                  onChange={(e) => setDevId(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#e4ebe7] px-3 font-mono text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="dev-int"
                  className="block text-xs font-medium text-[#435a52]"
                >
                  Interval (detik)
                </label>
                <input
                  id="dev-int"
                  type="number"
                  min={30}
                  max={86400}
                  required
                  value={devInterval}
                  onChange={(e) => setDevInterval(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#e4ebe7] px-3 font-mono text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="dev-name"
                className="block text-xs font-medium text-[#435a52]"
              >
                Nama titik pantau
              </label>
              <input
                id="dev-name"
                required
                placeholder="Titik Gambut Tanjung"
                value={devName}
                onChange={(e) => setDevName(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#e4ebe7] px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="dev-village"
                className="block text-xs font-medium text-[#435a52]"
              >
                Desa / lokasi
              </label>
              <input
                id="dev-village"
                required
                value={devVillage}
                onChange={(e) => setDevVillage(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#e4ebe7] px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="dev-lat"
                  className="block text-xs font-medium text-[#435a52]"
                >
                  Lintang
                </label>
                <input
                  id="dev-lat"
                  type="number"
                  step="any"
                  required
                  value={devLat}
                  onChange={(e) => setDevLat(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#e4ebe7] px-3 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="dev-lng"
                  className="block text-xs font-medium text-[#435a52]"
                >
                  Bujur
                </label>
                <input
                  id="dev-lng"
                  type="number"
                  step="any"
                  required
                  value={devLng}
                  onChange={(e) => setDevLng(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#e4ebe7] px-3 font-mono text-sm tabular-nums"
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#15704c] px-4 text-sm font-semibold text-white hover:bg-[#0e4a33]"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah &amp; buat X-Device-Key</span>
            </button>
          </form>

          {devices.length > 0 && (
            <div className="mt-6 border-t border-[#e4ebe7] pt-4">
              <h3 className="text-xs font-semibold text-[#435a52]">
                Rotasi kunci perangkat terdaftar
              </h3>
              <ul className="mt-2 divide-y divide-[#eff4f1]">
                {devices.map((d) => (
                  <li
                    key={d.deviceId}
                    className="flex items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <span className="font-mono font-semibold text-[#102019]">
                      {d.deviceId}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleRotateKey(d.deviceId)}
                      className="min-h-[36px] rounded-lg border border-[#e4ebe7] px-3 font-semibold text-[#8a5a2b] hover:bg-[#faf6f1]"
                    >
                      Rotasi kunci
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Read-only rule info (custom thresholds removed in Perbaikan Tahap 2) */}
        <section className="h-fit rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
          <h2 className="border-b border-[#e4ebe7] pb-3 text-base font-semibold text-[#102019]">
            Aturan Status Sistem (Tetap)
          </h2>
          <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#435a52]">
            <p>
              Batas kedalaman muka air ditetapkan di kode sebesar{' '}
              <strong className="font-mono text-[#102019]">
                {WATER_TABLE_REFERENCES.limitCm} cm
              </strong>{' '}
              ({WATER_TABLE_REFERENCES.limitMeters} m) berdasarkan{' '}
              <strong className="text-[#102019]">
                {WATER_TABLE_REFERENCES.regulationTitle}
              </strong>{' '}
              (kriteria kerusakan ekosistem gambut fungsi budi daya).
            </p>
            <p className="text-xs text-[#647b73]">
              Pengaturan ambang manual untuk kelembapan, suhu tanah, dan muka air
              telah dihapus karena tidak memiliki dasar ambang umum yang dapat
              diubah sembarangan. Parameter kelembapan dan suhu tanah ditampilkan
              sebagai data apa adanya.
            </p>
            <p className="text-xs text-[#647b73]">
              Peringatan lingkungan dibuat hanya saat status melewati batas 40 cm
              dan ditandai selesai ketika kembali dalam batas. Peringatan teknis
              (sensor rusak &amp; offline) dipisahkan tanpa duplikat.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
