import { useEffect, useState } from 'react';
import { APP_IDENTITY } from '../types';
import { BrandLogo } from './BrandLogo';

interface SplashScreenProps {
  onComplete: () => void;
}

export function SplashScreen({ onComplete }: SplashScreenProps) {
  const [phase, setPhase] = useState<'enter' | 'visible' | 'exit'>('enter');

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const quickTimer = window.setTimeout(onComplete, 400);
      return () => window.clearTimeout(quickTimer);
    }

    const visibleTimer = window.setTimeout(() => setPhase('visible'), 40);
    const exitTimer = window.setTimeout(() => setPhase('exit'), 1400);
    const doneTimer = window.setTimeout(onComplete, 1800);

    return () => {
      window.clearTimeout(visibleTimer);
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  const opacityClass =
    phase === 'enter'
      ? 'opacity-0 scale-[0.98]'
      : phase === 'visible'
        ? 'opacity-100 scale-100'
        : 'opacity-0 scale-[1.01]';

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white px-6 text-center transition-opacity duration-400 ${
        phase === 'exit' ? 'opacity-0' : 'opacity-100'
      }`}
      role="status"
      aria-label={`Memuat ${APP_IDENTITY.name}`}
    >
      <div
        className={`flex flex-col items-center gap-4 transition-all duration-500 ease-out ${opacityClass}`}
      >
        <BrandLogo size="lg" className="h-24 w-24" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#102019] sm:text-3xl">
            {APP_IDENTITY.name}
          </h1>
          <p className="mt-1.5 text-sm font-medium text-[#15704c]">
            {APP_IDENTITY.slogan}
          </p>
        </div>
      </div>
    </div>
  );
}
