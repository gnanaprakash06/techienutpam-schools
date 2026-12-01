import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { htmlPartialsPlugin } from './build/vite-partials-plugin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.resolve(__dirname, 'src');
const OUT_DIR = path.resolve(__dirname, 'dist');
const PUBLIC_DIR = path.resolve(__dirname, 'public');

const PAGE_ENTRIES = {
  main: path.resolve(SRC_ROOT, 'index.html'),
  solutions: path.resolve(SRC_ROOT, 'solutions/index.html'),
  freeDigitalAudit: path.resolve(SRC_ROOT, 'free-digital-audit/index.html'),
  contact: path.resolve(SRC_ROOT, 'contact/index.html'),
  privacyPolicy: path.resolve(SRC_ROOT, 'privacy-policy/index.html'),
  termsAndConditions: path.resolve(SRC_ROOT, 'terms-and-conditions/index.html'),
  cookiePolicy: path.resolve(SRC_ROOT, 'cookie-policy/index.html'),
  notFound: path.resolve(SRC_ROOT, '404.html'),
};

const INDEXABLE_ROUTES = [
  '/',
  '/solutions/',
  '/free-digital-audit/',
  '/contact/',
  '/privacy-policy/',
  '/terms-and-conditions/',
  '/cookie-policy/',
  '/404.html',
];

export default defineConfig(({ mode }) => {
  const rawEnv = loadEnv(mode, __dirname, 'VITE_');
  const siteUrl = rawEnv.VITE_SITE_URL || 'https://schools.techienutpam.com';
  const basePath = rawEnv.VITE_BASE_PATH || '/';
  const isNoindex = rawEnv.VITE_NOINDEX === 'true';

  const envConfig = {
    siteUrl,
    basePath,
    isNoindex,
    formEndpoint: rawEnv.VITE_FORM_ENDPOINT || '',
    turnstileSiteKey: rawEnv.VITE_TURNSTILE_SITE_KEY || '',
    gtmId: rawEnv.VITE_GTM_ID || '',
  };

  return {
    root: SRC_ROOT,
    publicDir: PUBLIC_DIR,
    base: basePath,
    plugins: [
      tailwindcss(),
      htmlPartialsPlugin({
        srcRoot: SRC_ROOT,
        outDir: OUT_DIR,
        siteUrl,
        basePath,
        env: envConfig,
        routes: INDEXABLE_ROUTES,
      }),
    ],
    build: {
      outDir: OUT_DIR,
      emptyOutDir: true,
      rollupOptions: {
        input: PAGE_ENTRIES,
      },
    },
  };
});
