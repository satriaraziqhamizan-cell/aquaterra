import { useState } from 'react';
import { Droplets } from 'lucide-react';
import { APP_IDENTITY } from '../types';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-9 w-9',
  md: 'h-11 w-11',
  lg: 'h-16 w-16',
};

export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${SIZE_MAP[size]} flex shrink-0 items-center justify-center rounded-lg bg-[#EFF4F1] text-[#0B6EBD] ${className}`}
        aria-label={`Logo ${APP_IDENTITY.name}`}
      >
        <Droplets className="h-1/2 w-1/2" />
      </div>
    );
  }

  return (
    <img
      src={APP_IDENTITY.logoPath}
      alt={`Logo ${APP_IDENTITY.name}`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${SIZE_MAP[size]} shrink-0 object-contain select-none ${className}`}
    />
  );
}
