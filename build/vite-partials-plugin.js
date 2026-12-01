import fs from 'node:fs';
import path from 'node:path';
import Handlebars from 'handlebars';

/**
 * Joins a configured base path (e.g. "/" or "/schools/") with a route path.
 */
function joinBasePath(basePath, targetPath) {
  const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`;
  const cleanTarget = targetPath.startsWith('/') ? targetPath.slice(1) : targetPath;
  return `${normalizedBase}${cleanTarget}`;
}

/**
 * Loads all JSON files inside src/data into a keyed object.
 */
function loadDataFiles(dataDir) {
  const data = {};
  if (!fs.existsSync(dataDir)) {
    return data;
  }
  for (const file of fs.readdirSync(dataDir)) {
    if (!file.endsWith('.json')) {
      continue;
    }
    const key = path.basename(file, '.json');
    const raw = fs.readFileSync(path.join(dataDir, file), 'utf8');
    data[key] = JSON.parse(raw);
  }
  return data;
}

/**
 * Registers every .hbs partial inside src/partials and core template helpers.
 */
function createHandlebarsEnv(partialsDir, basePath) {
  const hbs = Handlebars.create();

  hbs.registerHelper('eq', (a, b) => a === b);
  hbs.registerHelper('or', (a, b) => Boolean(a || b));
  hbs.registerHelper('and', (a, b) => Boolean(a && b));
  hbs.registerHelper('inc', (n) => Number(n) + 1);
  hbs.registerHelper('ifEq', (a, b, yesVal, noVal) => (a === b ? yesVal : noVal));
  hbs.registerHelper('navClass', (activeNav, target) => {
    const base = 'rounded-full px-3.5 py-2 text-sm font-medium transition-colors';
    return activeNav === target
      ? `${base} bg-indigo-50 font-semibold text-royal`
      : `${base} text-ink-dim hover:bg-canvas hover:text-ink`;
  });
  hbs.registerHelper('mobileNavClass', (activeNav, target) => {
    const base = 'flex min-h-11 items-center rounded-xl px-4 text-base font-medium';
    return activeNav === target
      ? `${base} bg-indigo-50 font-semibold text-royal`
      : `${base} text-ink hover:bg-canvas`;
  });
  hbs.registerHelper('url', (targetPath) => joinBasePath(basePath, targetPath || ''));
  hbs.registerHelper('cleanText', (value) =>
    String(value ?? '')
      .replace(/\s+/g, ' ')
      .trim()
  );
  hbs.registerHelper('json', (value) => {
    const cleaned = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : value;
    return new hbs.SafeString(JSON.stringify(cleaned));
  });

  if (fs.existsSync(partialsDir)) {
    for (const file of fs.readdirSync(partialsDir)) {
      if (!file.endsWith('.hbs')) {
        continue;
      }
      const name = path.basename(file, '.hbs');
      const source = fs.readFileSync(path.join(partialsDir, file), 'utf8');
      hbs.registerPartial(name, source);
    }
  }

  return hbs;
}

/**
 * Normalizes a Vite HTML filename to its canonical route path (e.g. "/solutions/").
 */
function resolveRoutePath(filename, srcRoot) {
  const rel = path.relative(srcRoot, filename).replace(/\\/g, '/');
  if (rel === 'index.html') {
    return '/';
  }
  if (rel.endsWith('/index.html')) {
    return `/${rel.slice(0, -'index.html'.length)}`;
  }
  return `/${rel}`;
}

/**
 * Generates dist/sitemap.xml and dist/robots.txt for indexable static routes.
 */
function writeSeoArtifacts({ outDir, siteUrl, basePath, isNoindex, routes }) {
  const cleanSiteUrl = siteUrl.replace(/\/+$/, '');
  const basePrefix = basePath === '/' ? '' : basePath.replace(/\/+$/, '');
  const today = new Date().toISOString().split('T')[0];

  const robotsLines = isNoindex
    ? ['User-agent: *', 'Disallow: /']
    : ['User-agent: *', 'Allow: /', '', `Sitemap: ${cleanSiteUrl}${basePrefix}/sitemap.xml`];

  fs.writeFileSync(path.join(outDir, 'robots.txt'), `${robotsLines.join('\n')}\n`, 'utf8');

  if (isNoindex) {
    return;
  }

  const indexableRoutes = routes.filter((route) => route !== '/404.html');
  const urlEntries = indexableRoutes
    .map((route) => {
      const priority = route === '/' ? '1.0' : route.includes('solutions') ? '0.9' : '0.7';
      const loc = `${cleanSiteUrl}${basePrefix}${route}`;
      return [
        '  <url>',
        `    <loc>${loc}</loc>`,
        `    <lastmod>${today}</lastmod>`,
        `    <priority>${priority}</priority>`,
        '  </url>',
      ].join('\n');
    })
    .join('\n');

  const sitemapXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urlEntries,
    '</urlset>',
    '',
  ].join('\n');

  fs.writeFileSync(path.join(outDir, 'sitemap.xml'), sitemapXml, 'utf8');
}

/**
 * Vite plugin that compiles HTML pages through Handlebars partials and emits SEO files.
 */
export function htmlPartialsPlugin(options) {
  const { srcRoot, outDir, siteUrl, basePath, env, routes } = options;
  const partialsDir = path.join(srcRoot, 'partials');
  const dataDir = path.join(srcRoot, 'data');

  return {
    name: 'techie-nutpam-html-partials',
    handleHotUpdate({ file, server }) {
      const normalized = file.replace(/\\/g, '/');
      if (normalized.includes('/src/partials/') || normalized.includes('/src/data/')) {
        server.ws.send({ type: 'full-reload' });
      }
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const hbs = createHandlebarsEnv(partialsDir, basePath);
        const data = loadDataFiles(dataDir);
        const routePath = resolveRoutePath(ctx.filename, srcRoot);
        const cleanSiteUrl = siteUrl.replace(/\/+$/, '');
        const basePrefix = basePath === '/' ? '' : basePath.replace(/\/+$/, '');
        const canonicalUrl = `${cleanSiteUrl}${basePrefix}${routePath}`;
        const ogImageUrl = `${cleanSiteUrl}${basePrefix}/og-schools-1200x630.webp`;

        const template = hbs.compile(html);
        const rendered = template({
          ...data,
          env,
          routePath,
          canonicalUrl,
          ogImageUrl,
          siteUrl: cleanSiteUrl,
          basePath,
          currentYear: new Date().getFullYear(),
        });
        return rendered.replace(/^<!doctype html>/i, '<!DOCTYPE html>');
      },
    },
    closeBundle() {
      if (!fs.existsSync(outDir)) {
        return;
      }
      writeSeoArtifacts({
        outDir,
        siteUrl,
        basePath,
        isNoindex: env.isNoindex,
        routes,
      });
    },
  };
}
