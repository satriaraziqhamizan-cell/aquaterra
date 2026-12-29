import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

// `npm run build` -> dist/ untuk server Express (alamat akar '/').
// `npm run build:pages` -> docs/ untuk GitHub Pages. Bila nama repo diganti,
// ubah alamat ini sesuai nama repo yang baru.
const PAGES_BASE = process.env.PAGES_BASE ?? '/aquaterra/';

export default defineConfig(({mode}) => {
  const isPages = mode === 'pages';
  const outDir = isPages ? 'docs' : 'dist';
  return {
    base: isPages ? PAGES_BASE : '/',
    build: {outDir, emptyOutDir: true},
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, outDir);
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // GitHub Pages menyajikan 404.html untuk alamat dalam seperti /app/peta.
      // Isinya sama dengan index.html supaya halaman bisa dimuat ulang.
      {
        name: 'github-pages-fallback',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error || !isPages) return;
          const dir = path.resolve(import.meta.dirname, outDir);
          fs.copyFileSync(path.join(dir, 'index.html'), path.join(dir, '404.html'));
          fs.writeFileSync(path.join(dir, '.nojekyll'), '');
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
