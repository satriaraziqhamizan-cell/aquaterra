/**
 * Awalan alamat aplikasi. '/' di server biasa, '/aquaterra/' di GitHub Pages.
 * Nilainya diisi Vite dari opsi `base` (lihat vite.config.ts).
 */
export const BASE_URL: string = import.meta.env?.BASE_URL ?? '/';

/** true pada versi statis GitHub Pages yang tidak punya server/API. */
export const IS_STATIC_SITE: boolean = import.meta.env?.MODE === 'pages';

/** '/app/ringkasan' -> '/aquaterra/app/ringkasan' */
export function withBase(path: string, base: string = BASE_URL): string {
  return base.replace(/\/+$/, '') + (path.startsWith('/') ? path : `/${path}`);
}

/** '/aquaterra/app/ringkasan' -> '/app/ringkasan' */
export function stripBase(pathname: string, base: string = BASE_URL): string {
  const awalan = base.replace(/\/+$/, '');
  if (!awalan) return pathname || '/';
  if (pathname === awalan) return '/';
  return pathname.startsWith(`${awalan}/`) ? pathname.slice(awalan.length) : pathname;
}
