import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Loader2,
  Mail,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { IS_STATIC_SITE } from '../lib/basePath';
import { auth, signInWithGoogle } from '../lib/firebase';
import { BrandLogo } from '../components/BrandLogo';
import { APP_IDENTITY } from '../types';

type AuthMode = 'login' | 'register' | 'forgot';

interface LoginPageProps {
  onBack: () => void;
  onAuthComplete: () => Promise<void>;
  onOpenDemo: () => void;
}

function mapFirebaseError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau kata sandi tidak cocok.';
    case 'auth/email-already-in-use':
      return 'Email ini sudah terdaftar. Silakan masuk atau gunakan "Lupa sandi".';
    case 'auth/weak-password':
      return 'Kata sandi terlalu lemah. Gunakan minimal 8 karakter.';
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid.';
    case 'auth/popup-closed-by-user':
      return 'Jendela masuk Google ditutup sebelum selesai.';
    case 'auth/popup-blocked':
      return 'Popup masuk Google diblokir browser. Izinkan popup lalu coba lagi.';
    case 'auth/operation-not-allowed':
      return 'Metode masuk ini belum diaktifkan di konsol autentikasi proyek. Gunakan "Masuk dengan Google".';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan. Tunggu beberapa saat lalu coba lagi.';
    default:
      return err instanceof Error ? err.message : 'Gagal masuk. Silakan coba lagi.';
  }
}

export function LoginPage({
  onBack,
  onAuthComplete,
  onOpenDemo,
}: LoginPageProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setNotice(null);
    setNeedsVerification(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setNeedsVerification(false);

    const trimmedEmail = email.trim();
    if (!trimmedEmail.includes('@') || !trimmedEmail.includes('.')) {
      setError('Masukkan alamat email yang valid.');
      return;
    }

    if (mode !== 'forgot' && password.length < 8) {
      setError('Kata sandi minimal 8 karakter.');
      return;
    }

    if (mode === 'register') {
      if (!fullName.trim()) {
        setError('Nama lengkap wajib diisi.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Konfirmasi kata sandi tidak cocok.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'forgot') {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setNotice('Tautan atur ulang kata sandi telah dikirim ke email Anda.');
        return;
      }

      if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(cred.user, { displayName: fullName.trim() });
        await sendEmailVerification(cred.user);
        await signOut(auth);
        setNotice(
          'Pendaftaran berhasil. Periksa kotak masuk email untuk verifikasi, lalu masuk kembali. Akun baru menunggu persetujuan admin.'
        );
        setMode('login');
        return;
      }

      const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      if (!cred.user.emailVerified) {
        setNeedsVerification(true);
        setError(
          'Email Anda belum diverifikasi. Silakan buka tautan verifikasi di kotak masuk email Anda.'
        );
        return;
      }

      await onAuthComplete();
    } catch (err) {
      setError(mapFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    setError(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setNotice('Email verifikasi berhasil dikirim ulang.');
    } catch (err) {
      setError(mapFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleClick = async () => {
    setError(null);
    setNotice(null);
    setNeedsVerification(false);
    setLoading(true);
    try {
      await signInWithGoogle();
      await onAuthComplete();
    } catch (err) {
      setError(mapFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f5f8f6] px-4 py-10 text-[#102019]">
      <div className="w-full max-w-md">
        <button
          type="button"
          onClick={onBack}
          className="mb-4 inline-flex min-h-[48px] items-center gap-2 rounded-xl px-2 text-sm font-medium text-[#435a52] transition-colors hover:text-[#102019]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke beranda</span>
        </button>

        <div className="rounded-2xl border border-[#e4ebe7] bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" />
            <div>
              <div className="text-base font-bold text-[#102019]">
                {APP_IDENTITY.name}
              </div>
              <div className="text-xs text-[#647b73]">{APP_IDENTITY.location}</div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-[#f5f8f6] p-1">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                mode === 'login'
                  ? 'bg-white text-[#102019] shadow-xs'
                  : 'text-[#647b73] hover:text-[#102019]'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                mode === 'register'
                  ? 'bg-white text-[#102019] shadow-xs'
                  : 'text-[#647b73] hover:text-[#102019]'
              }`}
            >
              Daftar
            </button>
            <button
              type="button"
              onClick={() => switchMode('forgot')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                mode === 'forgot'
                  ? 'bg-white text-[#102019] shadow-xs'
                  : 'text-[#647b73] hover:text-[#102019]'
              }`}
            >
              Lupa sandi
            </button>
          </div>

          {IS_STATIC_SITE && (
            <p className="mt-4 rounded-xl border border-[#8a5a2b]/25 bg-[#faf6f1] px-3.5 py-3 text-xs leading-relaxed text-[#5c3d1e]">
              Halaman ini versi tayang tanpa server, sehingga masuk dengan akun
              belum tersedia. Semua fitur dapat dicoba lewat{' '}
              <button
                type="button"
                onClick={onOpenDemo}
                className="font-semibold underline hover:text-[#102019]"
              >
                mode demo
              </button>
              .
            </p>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 space-y-2 rounded-xl border border-[#b91c1c]/25 bg-[#fef2f2] px-3.5 py-3 text-xs leading-relaxed text-[#991b1b]"
            >
              <div className="flex gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
              {needsVerification && auth.currentUser && (
                <button
                  type="button"
                  onClick={handleResendVerification}
                  className="font-semibold underline hover:text-[#7f1d1d]"
                >
                  Kirim ulang email verifikasi
                </button>
              )}
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="mt-4 flex gap-2.5 rounded-xl border border-[#15704c]/25 bg-[#eff6f2] px-3.5 py-3 text-xs leading-relaxed text-[#0e4a33]"
            >
              <Mail className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-medium text-[#435a52]"
                >
                  Nama lengkap
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#e4ebe7] bg-white px-3.5 text-sm text-[#102019] focus:border-[#15704c] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-[#435a52]"
              >
                Alamat email
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@contoh.id"
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#e4ebe7] bg-white px-3.5 text-sm text-[#102019] focus:border-[#15704c] focus:outline-none"
              />
            </div>

            {mode !== 'forgot' && (
              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-medium text-[#435a52]"
                >
                  Kata sandi
                </label>
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={
                    mode === 'login' ? 'current-password' : 'new-password'
                  }
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#e4ebe7] bg-white px-3.5 text-sm text-[#102019] focus:border-[#15704c] focus:outline-none"
                />
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-confirm"
                  className="block text-xs font-medium text-[#435a52]"
                >
                  Ulangi kata sandi
                </label>
                <input
                  id="auth-confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Samakan dengan kata sandi"
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#e4ebe7] bg-white px-3.5 text-sm text-[#102019] focus:border-[#15704c] focus:outline-none"
                />
                <p className="mt-2 text-xs leading-relaxed text-[#647b73]">
                  Wajib verifikasi email. Akun baru berstatus{' '}
                  <strong>menunggu</strong> sampai disetujui admin (kecuali akun
                  pertama yang otomatis menjadi admin awal).
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#15704c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0e4a33] disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {mode === 'login'
                  ? 'Masuk dengan email'
                  : mode === 'register'
                    ? 'Daftar akun baru'
                    : 'Kirim tautan reset'}
              </span>
            </button>
          </form>

          {mode !== 'forgot' && (
            <>
              <div className="my-5 flex items-center gap-3 text-xs text-[#647b73]">
                <div className="h-px flex-1 bg-[#e4ebe7]" />
                <span>atau</span>
                <div className="h-px flex-1 bg-[#e4ebe7]" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleClick}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#c9d5ce] bg-white px-4 text-sm font-semibold text-[#102019] transition-colors hover:border-[#15704c] hover:bg-[#f5f8f6] disabled:opacity-60"
              >
                <span>Masuk dengan Google</span>
              </button>
            </>
          )}

          <div className="mt-5 border-t border-[#e4ebe7] pt-4 text-center">
            <button
              type="button"
              onClick={onOpenDemo}
              className="min-h-[44px] text-xs font-semibold text-[#15704c] hover:text-[#0e4a33] hover:underline"
            >
              Coba tanpa akun (mode demo juri)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
