// アプリ本体と大崎上島町の地図を端末に保存し、電波がなくても開けるようにする。
// 更新するときは V と index.html の ?v= を同じ番号に上げる
const V = '5', APP = 'saigai-app-v' + V, LIB = 'saigai-app-lib-v1', MAP = 'saigai-app-map-v1', MAX = 500;
const SHELL = ['./', 'manifest.webmanifest', 'css/base.css?v=' + V, 'css/google.css?v=' + V, 'css/app.css?v=' + V, 'js/geo.js?v=' + V, 'js/data.js?v=' + V, 'js/icons.js?v=' + V, 'js/camera.js?v=' + V, 'js/mapstyle.js?v=' + V, 'js/app.js?v=' + V, 'js/install.js?v=' + V, 'icons/icon-192.png'];
const LIBS = ['https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js', 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css'];

self.addEventListener('install', e => e.waitUntil((async () => {
  await (await caches.open(APP)).addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
  await (await caches.open(LIB)).addAll(LIBS);
  self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  // 同じドメインの別アプリのキャッシュには触らない
  for (const k of await caches.keys()) if (k.startsWith('saigai-app-') && ![APP, LIB, MAP].includes(k)) await caches.delete(k);
  await self.clients.claim();
})()));

const put = async (name, req, res) => { if (res.ok) { const c = await caches.open(name); await c.put(req, res); if (name === MAP) { const k = await c.keys(); for (let i = 0; i < k.length - MAX; i++) await c.delete(k[i]); } } };
async function fresh(e, name, ms) {           // 新しいものを優先。遅い・圏外なら保存分
  const own = name === APP;                   // 自分のファイルはブラウザの一時保存を使わず、必ず新しいか確かめる
  const net = (own ? fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(e.request)).then(r => { e.waitUntil(put(name, e.request, r.clone())); return r; });
  const old = await caches.match(e.request, { ignoreSearch: e.request.mode === 'navigate' });
  if (!old) return net;
  return Promise.race([net.catch(() => old), new Promise(r => setTimeout(() => r(old), ms))]);
}
async function saved(e, name) {               // 保存分を優先
  const old = await caches.match(e.request); if (old) return old;
  const r = await fetch(e.request); e.waitUntil(put(name, e.request, r.clone())); return r;
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin === location.origin) { if (u.pathname.startsWith(new URL(self.registration.scope).pathname)) e.respondWith(fresh(e, APP, 3000)); }
  else if (u.host === 'tiles.openfreemap.org') e.respondWith(/\.pbf$/.test(u.pathname) ? saved(e, MAP) : fresh(e, MAP, 3000));
  else if (/^(unpkg\.com|fonts\.(googleapis|gstatic)\.com)$/.test(u.host)) e.respondWith(saved(e, LIB));
});
