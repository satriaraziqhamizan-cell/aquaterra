import { FormEvent, useEffect, useState } from 'react';
import { Camera, MapPin, Plus } from 'lucide-react';
import {
  INITIAL_DEMO_VERIFICATIONS,
  type DemoVerificationItem,
} from '../../data/demoSimulation';
import { authFetch } from '../../lib/firebase';
import { DemoDeviceReading, UserRole } from '../../types';

interface VerifikasiPageProps {
  mode: 'demo' | 'auth';
  role: UserRole;
  devices: DemoDeviceReading[];
}

const CONDITION_LABELS: Record<DemoVerificationItem['condition'], string> = {
  normal: 'Normal / lembap',
  kering: 'Kering / rawan',
  basah: 'Basah / tergenang',
  sensor_bermasalah: 'Sensor bermasalah',
};

export default function VerifikasiPage({
  mode,
  role,
  devices,
}: VerifikasiPageProps) {
  const canSubmit = role === 'admin' || role === 'petugas';
  const [items, setItems] = useState<DemoVerificationItem[]>(
    mode === 'demo' ? INITIAL_DEMO_VERIFICATIONS : []
  );
  const [loading, setLoading] = useState(mode === 'auth');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deviceId, setDeviceId] = useState(devices[0]?.deviceId ?? '');
  const [condition, setCondition] =
    useState<DemoVerificationItem['condition']>('normal');
  const [latitude, setLatitude] = useState(String(devices[0]?.lat ?? ''));
  const [longitude, setLongitude] = useState(String(devices[0]?.lng ?? ''));
  const [photoUrl, setPhotoUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [actionTaken, setActionTaken] = useState('');

  useEffect(() => {
    if (mode !== 'auth') return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    authFetch('/api/verifications')
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? 'Gagal memuat data verifikasi.');
        if (!cancelled) {
          setItems(
            (data.verifications as Array<Record<string, unknown>>).map((r) => ({
              id: Number(r.id),
              deviceId: String(r.deviceId),
              observedAt: String(r.observedAt),
              latitude: typeof r.latitude === 'number' ? r.latitude : null,
              longitude: typeof r.longitude === 'number' ? r.longitude : null,
              photoUrl: typeof r.photoUrl === 'string' ? r.photoUrl : null,
              condition: r.condition as DemoVerificationItem['condition'],
              notes: String(r.notes),
              actionTaken: String(r.actionTaken),
              authorName: typeof r.authorName === 'string' ? r.authorName : null,
              authorEmail: String(r.authorEmail ?? ''),
              isSimulated: false,
            }))
          );
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Gagal memuat data.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const handleUseLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
      },
      () => {
        setError('Lokasi GPS tidak dapat diakses di perangkat ini.');
      }
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!deviceId || !notes.trim() || !actionTaken.trim()) return;
    setError(null);

    const safePhoto =
      photoUrl.trim() && /^https?:\/\//i.test(photoUrl.trim())
        ? photoUrl.trim()
        : null;

    if (mode === 'demo') {
      const next: DemoVerificationItem = {
        id: Date.now(),
        deviceId,
        observedAt: new Date().toISOString(),
        latitude: latitude ? Number(latitude) : null,
        longitude: longitude ? Number(longitude) : null,
        photoUrl: safePhoto,
        condition,
        notes: notes.trim(),
        actionTaken: actionTaken.trim(),
        authorName: role === 'admin' ? 'Admin Demo' : 'Petugas Demo',
        authorEmail: 'demo@gambut-sentinel.id',
        isSimulated: true,
      };
      setItems((prev) => [next, ...prev]);
      setNotes('');
      setActionTaken('');
      setPhotoUrl('');
      return;
    }

    setSaving(true);
    try {
      const res = await authFetch('/api/verifications', {
        method: 'POST',
        body: JSON.stringify({
          device_id: deviceId,
          latitude: latitude ? Number(latitude) : null,
          longitude: longitude ? Number(longitude) : null,
          photo_url: safePhoto,
          condition,
          notes: notes.trim(),
          action_taken: actionTaken.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Gagal menyimpan verifikasi.');

      const refresh = await authFetch('/api/verifications');
      const refData = await refresh.json();
      if (refresh.ok) {
        setItems(
          (refData.verifications as Array<Record<string, unknown>>).map((r) => ({
            id: Number(r.id),
            deviceId: String(r.deviceId),
            observedAt: String(r.observedAt),
            latitude: typeof r.latitude === 'number' ? r.latitude : null,
            longitude: typeof r.longitude === 'number' ? r.longitude : null,
            photoUrl: typeof r.photoUrl === 'string' ? r.photoUrl : null,
            condition: r.condition as DemoVerificationItem['condition'],
            notes: String(r.notes),
            actionTaken: String(r.actionTaken),
            authorName: typeof r.authorName === 'string' ? r.authorName : null,
            authorEmail: String(r.authorEmail ?? ''),
            isSimulated: false,
          }))
        );
      }
      setNotes('');
      setActionTaken('');
      setPhotoUrl('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#102019]">
          Verifikasi Lapangan {mode === 'demo' ? '(SIMULASI)' : ''}
        </h1>
        <p className="mt-1 text-sm text-[#435a52]">
          Dokumentasi foto, lokasi, waktu, hasil pengamatan, dan tindakan nyata
          petugas di lokasi gambut.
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

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          {loading ? (
            <div className="h-48 animate-pulse rounded-2xl border border-[#e4ebe7] bg-white" />
          ) : items.length === 0 ? (
            <section className="rounded-2xl border border-[#e4ebe7] bg-white p-8 text-center">
              <p className="text-sm font-medium text-[#102019]">
                Belum ada laporan verifikasi lapangan.
              </p>
              <p className="mt-1 text-xs text-[#647b73]">
                {canSubmit
                  ? 'Gunakan formulir di samping untuk menambahkan pengamatan pertama.'
                  : 'Laporan yang dikirim petugas akan muncul di sini.'}
              </p>
            </section>
          ) : (
            items.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border border-[#e4ebe7] bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-sm font-semibold text-[#102019]">
                    {item.deviceId} · {CONDITION_LABELS[item.condition]}
                    {item.isSimulated && (
                      <span className="ml-2 text-xs font-semibold text-[#8a5a2b]">
                        [SIMULASI]
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-xs text-[#647b73] tabular-nums">
                    {new Date(item.observedAt).toLocaleString('id-ID', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#435a52]">{item.notes}</p>
                <p className="mt-1.5 text-xs text-[#102019]">
                  <strong>Tindakan:</strong> {item.actionTaken}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#647b73]">
                  <span>Oleh: {item.authorName ?? item.authorEmail}</span>
                  {item.latitude !== null && item.longitude !== null && (
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <MapPin className="h-3.5 w-3.5" />
                      {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)}
                    </span>
                  )}
                  {item.photoUrl && (
                    <a
                      href={item.photoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#15704c] hover:underline"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Lihat foto
                    </a>
                  )}
                </div>
              </article>
            ))
          )}
        </div>

        <section className="h-fit rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-xs">
          <h2 className="border-b border-[#e4ebe7] pb-3 text-base font-semibold text-[#102019]">
            Catat Verifikasi Baru
          </h2>

          {!canSubmit ? (
            <p className="mt-4 text-sm text-[#647b73]">
              Peran <strong>Tamu / Masyarakat</strong> hanya dapat membaca laporan.
              Pencatatan lapangan tersedia untuk <strong>Petugas Lapangan</strong>{' '}
              dan <strong>Admin</strong>.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="vf-dev"
                  className="block text-xs font-medium text-[#435a52]"
                >
                  Perangkat
                </label>
                <select
                  id="vf-dev"
                  value={deviceId}
                  onChange={(e) => setDeviceId(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#e4ebe7] bg-white px-3 text-sm focus:border-[#15704c] focus:outline-none"
                >
                  {devices.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.deviceId} — {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="vf-cond"
                  className="block text-xs font-medium text-[#435a52]"
                >
                  Kondisi lapangan
                </label>
                <select
                  id="vf-cond"
                  value={condition}
                  onChange={(e) =>
                    setCondition(e.target.value as DemoVerificationItem['condition'])
                  }
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#e4ebe7] bg-white px-3 text-sm focus:border-[#15704c] focus:outline-none"
                >
                  <option value="normal">Normal / lembap</option>
                  <option value="kering">Kering / rawan</option>
                  <option value="basah">Basah / tergenang</option>
                  <option value="sensor_bermasalah">Sensor bermasalah</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="vf-lat"
                    className="block text-xs font-medium text-[#435a52]"
                  >
                    Lintang
                  </label>
                  <input
                    id="vf-lat"
                    type="number"
                    step="any"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-[#e4ebe7] px-3 font-mono text-xs tabular-nums focus:border-[#15704c] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="vf-lng"
                    className="block text-xs font-medium text-[#435a52]"
                  >
                    Bujur
                  </label>
                  <input
                    id="vf-lng"
                    type="number"
                    step="any"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-[#e4ebe7] px-3 font-mono text-xs tabular-nums focus:border-[#15704c] focus:outline-none"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={handleUseLocation}
                className="text-xs font-semibold text-[#15704c] hover:underline"
              >
                Ambil koordinat GPS saat ini
              </button>

              <div>
                <label
                  htmlFor="vf-photo"
                  className="block text-xs font-medium text-[#435a52]"
                >
                  Tautan foto (opsional, https://)
                </label>
                <input
                  id="vf-photo"
                  type="url"
                  placeholder="https://..."
                  value={photoUrl}
                  onChange={(e) => setPhotoUrl(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#e4ebe7] px-3 text-sm focus:border-[#15704c] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="vf-notes"
                  className="block text-xs font-medium text-[#435a52]"
                >
                  Hasil pengamatan
                </label>
                <textarea
                  id="vf-notes"
                  required
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Tinggi muka air di mistar ukur 34 cm, tanah cukup lembap."
                  className="mt-1.5 w-full rounded-xl border border-[#e4ebe7] px-3 py-2 text-sm focus:border-[#15704c] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="vf-action"
                  className="block text-xs font-medium text-[#435a52]"
                >
                  Tindakan yang dilakukan
                </label>
                <input
                  id="vf-action"
                  type="text"
                  required
                  value={actionTaken}
                  onChange={(e) => setActionTaken(e.target.value)}
                  placeholder="Contoh: Bersihkan corong hujan & foto kondisi kanal."
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#e4ebe7] px-3 text-sm focus:border-[#15704c] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={saving || devices.length === 0}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#15704c] px-4 text-sm font-semibold text-white hover:bg-[#0e4a33] disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                <span>
                  {saving
                    ? 'Menyimpan...'
                    : mode === 'demo'
                      ? 'Simpan (SIMULASI)'
                      : 'Simpan Verifikasi'}
                </span>
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
