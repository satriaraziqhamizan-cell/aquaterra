import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { DemoRoleModal } from './components/DemoRoleModal';
import { SplashScreen } from './components/SplashScreen';
import { Toast } from './components/Toast';
import { stripBase, withBase } from './lib/basePath';
import { auth, authFetch, logOut } from './lib/firebase';
import { DashboardShell } from './pages/DashboardShell';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { PendingApprovalPage } from './pages/PendingApprovalPage';
import { PrivacyPage } from './pages/PrivacyPage';
import {
  APP_IDENTITY,
  AppSection,
  AuthUserProfile,
  DemoScenario,
  DemoSession,
  ROLE_LABELS,
  SCENARIO_LABELS,
  ToastMessage,
  UserRole,
} from './types';

const SPLASH_KEY = 'gs_splash_seen';
const DEMO_KEY = 'gs_demo_session';

const VALID_SECTIONS: AppSection[] = [
  'ringkasan',
  'sisa-hari',
  'uji-sekat',
  'peta',
  'sensor',
  'dasar-perhitungan',
  'prediksi',
  'rekomendasi',
  'verifikasi',
  'riwayat',
  'panduan',
  'profil',
  'pengaturan',
];

function readDemoSession(): DemoSession | null {
  try {
    const raw = window.sessionStorage.getItem(DEMO_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DemoSession>;
    if (
      parsed.active === true &&
      (parsed.role === 'admin' || parsed.role === 'petugas' || parsed.role === 'tamu') &&
      (parsed.scenario === 'normal' ||
        parsed.scenario === 'awal_kemarau' ||
        parsed.scenario === 'pengeringan' ||
        parsed.scenario === 'pembasahan' ||
        parsed.scenario === 'sensor_rusak')
    ) {
      return parsed as DemoSession;
    }
    return null;
  } catch {
    return null;
  }
}

function writeDemoSession(session: DemoSession | null): void {
  try {
    if (!session) {
      window.sessionStorage.removeItem(DEMO_KEY);
    } else {
      window.sessionStorage.setItem(DEMO_KEY, JSON.stringify(session));
    }
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}

function parseSectionFromPath(pathname: string): AppSection {
  if (!pathname.startsWith('/app/')) return 'ringkasan';
  const seg = pathname.slice('/app/'.length).split('/')[0] as AppSection;
  return VALID_SECTIONS.includes(seg) ? seg : 'ringkasan';
}

function hasSeenSplash(): boolean {
  try {
    return window.sessionStorage.getItem(SPLASH_KEY) === '1';
  } catch {
    return true;
  }
}

function markSplashSeen(): void {
  try {
    window.sessionStorage.setItem(SPLASH_KEY, '1');
  } catch {
    // Abaikan jika sessionStorage diblokir
  }
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? stripBase(window.location.pathname) : '/'
  );
  const [demoSession, setDemoSession] = useState<DemoSession | null>(() =>
    typeof window !== 'undefined' ? readDemoSession() : null
  );
  const [authUser, setAuthUser] = useState<AuthUserProfile | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (readDemoSession()) return false;
    return !hasSeenSplash();
  });

  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const navigate = useCallback((to: string, replace = false) => {
    if (replace) {
      window.history.replaceState({}, '', withBase(to));
    } else {
      window.history.pushState({}, '', withBase(to));
    }
    setPathname(to);
    window.scrollTo({ top: 0 });
  }, []);

  const showToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'info') => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), text, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3200);
    },
    []
  );

  const syncServerProfile = useCallback(async (): Promise<AuthUserProfile | null> => {
    const current = auth.currentUser;
    if (!current) {
      setAuthUser(null);
      return null;
    }

    const res = await authFetch('/api/me');
    if (!res.ok) {
      throw new Error('Gagal memverifikasi akun ke server.');
    }
    const profile = (await res.json()) as AuthUserProfile;
    setAuthUser(profile);
    return profile;
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setAuthUser(null);
        setAuthChecked(true);
        return;
      }

      // Wajib verifikasi email untuk provider email/password
      const isPasswordProvider = firebaseUser.providerData.some(
        (p) => p.providerId === 'password'
      );
      if (isPasswordProvider && !firebaseUser.emailVerified) {
        setAuthUser(null);
        setAuthChecked(true);
        return;
      }

      try {
        await syncServerProfile();
      } catch (err) {
        console.error('Auth sync error:', err);
        setAuthUser(null);
      } finally {
        setAuthChecked(true);
      }
    });
    return () => unsub();
  }, [syncServerProfile]);

  useEffect(() => {
    const onPopState = () => setPathname(stripBase(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.title = `${APP_IDENTITY.name} — ${APP_IDENTITY.slogan}`;
  }, []);

  const isAuthenticatedApproved = authUser?.status === 'disetujui';
  const isAuthenticatedPending =
    authUser?.status === 'menunggu' || authUser?.status === 'ditolak';

  useEffect(() => {
    if (!authChecked && !demoSession) return;

    if (isAuthenticatedApproved) {
      if (pathname === '/' || pathname === '/masuk' || pathname === '/menunggu') {
        navigate('/app/ringkasan', true);
      }
      return;
    }

    if (isAuthenticatedPending) {
      if (pathname !== '/menunggu' && pathname !== '/privasi' && !demoSession) {
        navigate('/menunggu', true);
      }
      return;
    }

    if (demoSession && pathname === '/') {
      navigate('/app/ringkasan', true);
    } else if (!demoSession && pathname.startsWith('/app')) {
      navigate('/masuk', true);
    }
  }, [
    authChecked,
    isAuthenticatedApproved,
    isAuthenticatedPending,
    demoSession,
    pathname,
    navigate,
  ]);

  const handleSplashComplete = useCallback(() => {
    markSplashSeen();
    setShowSplash(false);
  }, []);

  const handleAuthComplete = async () => {
    const profile = await syncServerProfile();
    if (!profile) return;

    // Matikan mode demo bila pengguna masuk akun asli
    setDemoSession(null);
    writeDemoSession(null);

    if (profile.status === 'disetujui') {
      navigate('/app/ringkasan', true);
      showToast(`Selamat datang, ${ROLE_LABELS[profile.role]}.`, 'success');
    } else {
      navigate('/menunggu', true);
    }
  };

  const handleCheckApprovalAgain = async () => {
    try {
      const profile = await syncServerProfile();
      if (profile?.status === 'disetujui') {
        navigate('/app/ringkasan', true);
        showToast('Akun Anda sudah disetujui!', 'success');
      } else {
        showToast('Status akun masih menunggu persetujuan admin.', 'info');
      }
    } catch {
      showToast('Gagal memeriksa status akun. Coba lagi nanti.', 'warning');
    }
  };

  const handleSignOut = async () => {
    try {
      await logOut();
    } catch {
      // Abaikan error keluar
    }
    setAuthUser(null);
    navigate('/', true);
    showToast('Anda telah keluar dari akun.', 'info');
  };

  const handleSelectDemoRole = (role: UserRole) => {
    const next: DemoSession = {
      active: true,
      role,
      scenario: demoSession?.scenario ?? 'normal',
      startedAt: new Date().toISOString(),
    };
    const isSwitching = demoSession !== null;
    setDemoSession(next);
    writeDemoSession(next);
    setRoleModalOpen(false);
    navigate(isSwitching ? pathname : '/app/ringkasan');
    showToast(
      `Mode demo SIMULASI aktif sebagai ${ROLE_LABELS[role]}.`,
      'success'
    );
  };

  const handleChangeScenario = (scenario: DemoScenario) => {
    if (!demoSession) return;
    const next: DemoSession = { ...demoSession, scenario };
    setDemoSession(next);
    writeDemoSession(next);
    showToast(
      `Skenario diubah ke "${SCENARIO_LABELS[scenario]}" (SIMULASI).`,
      scenario === 'sensor_rusak' ? 'warning' : 'info'
    );
  };

  const handleResetDemo = () => {
    if (!demoSession) return;
    const next: DemoSession = {
      active: true,
      role: demoSession.role,
      scenario: 'normal',
      startedAt: new Date().toISOString(),
    };
    setDemoSession(next);
    writeDemoSession(next);
    navigate('/app/ringkasan');
    showToast('Data simulasi direset ke skenario Normal.', 'success');
  };

  const handleExitDemo = () => {
    setDemoSession(null);
    writeDemoSession(null);
    navigate('/', true);
    showToast('Anda telah keluar dari mode demo SIMULASI.', 'info');
  };

  const renderRoute = () => {
    if (pathname === '/masuk') {
      return (
        <LoginPage
          onBack={() => navigate('/')}
          onAuthComplete={handleAuthComplete}
          onOpenDemo={() => setRoleModalOpen(true)}
        />
      );
    }

    if (pathname === '/menunggu') {
      return (
        <PendingApprovalPage
          email={authUser?.email}
          status={authUser?.status === 'ditolak' ? 'ditolak' : 'menunggu'}
          onCheckAgain={authUser ? () => void handleCheckApprovalAgain() : undefined}
          onSignOut={authUser ? () => void handleSignOut() : undefined}
          onBackHome={() => navigate('/')}
          onOpenDemo={() => setRoleModalOpen(true)}
        />
      );
    }

    if (pathname === '/privasi') {
      return (
        <PrivacyPage
          onBack={() =>
            navigate(
              isAuthenticatedApproved || demoSession ? '/app/ringkasan' : '/'
            )
          }
        />
      );
    }

    if (pathname.startsWith('/app') && isAuthenticatedApproved && authUser) {
      return (
        <DashboardShell
          mode="auth"
          role={authUser.role}
          authUser={authUser}
          section={parseSectionFromPath(pathname)}
          onNavigateSection={(sec) => navigate(`/app/${sec}`)}
          onExit={() => void handleSignOut()}
        />
      );
    }

    if (pathname.startsWith('/app') && demoSession) {
      return (
        <DashboardShell
          mode="demo"
          role={demoSession.role}
          demoSession={demoSession}
          section={parseSectionFromPath(pathname)}
          onNavigateSection={(sec) => navigate(`/app/${sec}`)}
          onChangeScenario={handleChangeScenario}
          onOpenRoleModal={() => setRoleModalOpen(true)}
          onResetDemo={handleResetDemo}
          onExit={handleExitDemo}
        />
      );
    }

    return (
      <LandingPage
        onGoLogin={() => navigate('/masuk')}
        onOpenDemo={() => setRoleModalOpen(true)}
        onGoPrivacy={() => navigate('/privasi')}
      />
    );
  };

  return (
    <>
      {showSplash && !isAuthenticatedApproved && (
        <SplashScreen onComplete={handleSplashComplete} />
      )}
      {renderRoute()}
      {roleModalOpen && (
        <DemoRoleModal
          onClose={() => setRoleModalOpen(false)}
          onSelectRole={handleSelectDemoRole}
        />
      )}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}
