# TechieNutpam Schools (`techienutpam-schools`)

Static marketing and lead-generation website for **TechieNutpam Schools** — the dedicated K-12 education vertical of [TechieNutpam (OPC) Private Limited](https://techienutpam.com/).

## Tech Stack

- **HTML5 + Handlebars partials** (compile-time only via `build/vite-partials-plugin.js`; zero runtime template engine shipped)
- **Tailwind CSS v4** (`@tailwindcss/vite`, compiled and tree-shaken into a single minified stylesheet)
- **Vanilla ES Modules** (`src/scripts/main.js`, `consent.js`, `audit-form.js`)
- **Vite 8** multi-page static build outputting extensionless routes in `dist/`
- **Quality Gates:** ESLint 10, Prettier (`prettier-plugin-tailwindcss`), and `html-validate`

## Prerequisites

- Node.js `v24.20.0` (pinned in `.nvmrc`)
- npm `>=10.0.0`

## Getting Started

```bash
cp .env.example .env
npm install
npm run dev
```

## Available Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite local development server with HMR for pages, `.hbs` partials, and `.json` data |
| `npm run build` | Compile static multi-page bundle into `dist/` and generate `sitemap.xml` + `robots.txt` |
| `npm run preview` | Preview the production `dist/` build locally |
| `npm run lint:js` | Run ESLint across JS source and build scripts |
| `npm run lint:html` | Validate generated static HTML in `dist/` against HTML5 & anti-inline-style rules |
| `npm run format` | Format all source files with Prettier |
| `npm run check` | Run JS lint, format check, production build, and HTML validation |

## Environment Variables

Configure these in `.env` (never commit `.env` to Git):

| Variable | Description | Default |
| --- | --- | --- |
| `VITE_SITE_URL` | Canonical production URL without trailing slash | `https://schools.techienutpam.com` |
| `VITE_BASE_PATH` | Subpath prefix if mounted under a parent domain (e.g. `/schools/`) | `/` |
| `VITE_NOINDEX` | Set `true` on staging to emit `noindex, nofollow` and `Disallow: /` | `false` |
| `VITE_FORM_ENDPOINT` | HTTPS endpoint receiving Free Digital Audit & Contact enquiries | `""` |
| `VITE_TURNSTILE_SITE_KEY` | Public Cloudflare Turnstile site key for form spam protection | `""` |
| `VITE_GTM_ID` | Google Tag Manager ID (loaded only after explicit cookie consent) | `""` |

## Deployment

Deploy the static `dist/` directory to Cloudflare Pages, Vercel, Netlify, or Nginx with HTTPS enforced. Security and caching headers are pre-configured in `public/_headers` and `vercel.json`.

## Ownership & Standards

- **Owner:** TechieNutpam (OPC) Private Limited — Velachery, Chennai
- **Standards Checklist:** Tracked in `docs/standards-checklist.md`
