import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, '..');
const srcDir = path.join(root, 'src');
const standaloneDir = path.join(root, 'dist-standalone');
const wwwDir = path.join(root, 'www');

fs.mkdirSync(standaloneDir, { recursive: true });
fs.mkdirSync(wwwDir, { recursive: true });

const jsOrder = [
  'core/real48.js',
  'core/lines-core.js',
  'audio/sound.js',
  'render/theme.js',
  'render/art.js',
  'render/stage.js',
  'store/records.js',
  'app.js',
];

function stripModuleSyntax(code) {
  // Remove multi-line or single-line import statements
  let out = code.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '');
  out = out.replace(/^\s*import\s+['"][^'"]+['"];?\s*$/gm, '');
  // Replace `export function`, `export const`, `export class`, `export let`
  out = out.replace(/^\s*export\s+(?=(?:function|const|let|var|class)\b)/gm, '');
  return out;
}

const bundledParts = jsOrder.map((rel) => {
  const full = path.join(srcDir, rel);
  const raw = fs.readFileSync(full, 'utf8');
  return `// --- ${rel} ---\n` + stripModuleSyntax(raw);
});

const bundleJs = `(() => {\n'use strict';\n${bundledParts.join('\n')}\n})();\n`;

// Validate bundled JS syntax before writing
new vm.Script(bundleJs, { filename: 'bundle.js' });

const css = fs.readFileSync(path.join(srcDir, 'styles.css'), 'utf8');
const htmlTemplate = fs.readFileSync(path.join(srcDir, 'index.html'), 'utf8');

function buildHtml({ pwa }) {
  let html = htmlTemplate;
  const pwaHead = pwa
    ? `\n  <link rel="manifest" href="manifest.webmanifest">\n  <link rel="icon" type="image/svg+xml" href="icon.svg">\n  <link rel="apple-touch-icon" href="icon.svg">`
    : '';
  const swScript = pwa
    ? `\n  <script>\n    if ('serviceWorker' in navigator && location.protocol !== 'file:') {\n      window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));\n    }\n  </script>`
    : '';

  html = html.replace('  <link rel="stylesheet" href="styles.css">', `${pwaHead}\n  <style>\n${css}\n  </style>`);
  html = html.replace('  <script type="module" src="app.js"></script>', `  <script>\n${bundleJs}\n  </script>${swScript}`);
  return html;
}

const standaloneHtml = buildHtml({ pwa: false });
const standalonePath = path.join(standaloneDir, 'color-lines.html');
fs.writeFileSync(standalonePath, standaloneHtml, 'utf8');

const wwwHtml = buildHtml({ pwa: true });
fs.writeFileSync(path.join(wwwDir, 'index.html'), wwwHtml, 'utf8');

const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="96" fill="#181820"/>
  <rect x="36" y="36" width="440" height="440" rx="72" fill="#a8a8a8" stroke="#f0f0f0" stroke-width="12"/>
  <rect x="64" y="64" width="384" height="384" rx="52" fill="#121216"/>
  <defs>
    <radialGradient id="g1" cx="35%" cy="32%" r="65%"><stop offset="0%" stop-color="#ff9c9c"/><stop offset="50%" stop-color="#dc1414"/><stop offset="100%" stop-color="#5e0404"/></radialGradient>
    <radialGradient id="g2" cx="35%" cy="32%" r="65%"><stop offset="0%" stop-color="#8cff8c"/><stop offset="50%" stop-color="#16a616"/><stop offset="100%" stop-color="#064806"/></radialGradient>
    <radialGradient id="g3" cx="35%" cy="32%" r="65%"><stop offset="0%" stop-color="#b4f4ff"/><stop offset="50%" stop-color="#14c4f0"/><stop offset="100%" stop-color="#045275"/></radialGradient>
    <radialGradient id="g4" cx="35%" cy="32%" r="65%"><stop offset="0%" stop-color="#ffffb8"/><stop offset="50%" stop-color="#f2cc12"/><stop offset="100%" stop-color="#755400"/></radialGradient>
  </defs>
  <circle cx="164" cy="164" r="64" fill="url(#g1)"/>
  <circle cx="348" cy="164" r="64" fill="url(#g2)"/>
  <circle cx="164" cy="348" r="64" fill="url(#g3)"/>
  <circle cx="348" cy="348" r="64" fill="url(#g4)"/>
  <path d="M186 248 L174 196 L216 224 L256 184 L296 224 L338 196 L326 248 Z" fill="#ffd828" stroke="#7c5200" stroke-width="8"/>
</svg>\n`;
fs.writeFileSync(path.join(wwwDir, 'icon.svg'), iconSvg, 'utf8');

const manifest = {
  name: 'Цветные линии (Color Lines 1992)',
  short_name: 'Цветные линии',
  description: 'Классическая игра Цветные линии (Gamos, 1992) с точным оригинальным движком и HD/Pixel графикой.',
  start_url: './index.html',
  display: 'standalone',
  orientation: 'any',
  background_color: '#000000',
  theme_color: '#b4b4b4',
  icons: [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
    { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
  ],
};
fs.writeFileSync(path.join(wwwDir, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2), 'utf8');

const swJs = `const CACHE_NAME = 'color-lines-1992-v2';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
`;
fs.writeFileSync(path.join(wwwDir, 'sw.js'), swJs, 'utf8');

console.log(`Built standalone: ${standalonePath} (${(Buffer.byteLength(standaloneHtml) / 1024).toFixed(1)} KB)`);
console.log(`Built PWA www:    ${wwwDir}`);
