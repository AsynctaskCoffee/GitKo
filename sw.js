// GitKo dosya önbelleği (launcher + tam çevrimdışı mod). HTML sayfaları, oyun dosyaları (assets/, js/, vendor/, zones/, k2d/, css)
// ve launcher önbelleği Cache Storage üzerinden verilir; ilk ziyaret sonrası tamamen internetsiz (offline) oynanabilir.
const CACHE = 'ko-dosyalar-v15';
const DEPO = 'https://vnlevnlsyyqkofnplzdm.supabase.co/storage/v1/object/public/zones/';
const KOK = new URL('.', self.location.href);
const KOK_YOL = KOK.pathname;
let MAN = null, manV = '', manT = 0, manP = null;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));

const goreliYol = (u) => (u.origin === KOK.origin && u.pathname.startsWith(KOK_YOL) ? u.pathname.slice(KOK_YOL.length) : '');
const siteDosyasi = (u) => /^(assets|js|vendor|zones|k2d)\/|^(client|panel)\.css$|^(index|launcher|oyun|magaza|envanter)\.html$/.test(goreliYol(u));
const depoDosyasi = (u) => u.href.startsWith(DEPO) && !/\.json$/i.test(u.pathname);

async function manifest(v) {
  const eski = !MAN || (v && v !== manV) || Date.now() - manT > 300000;
  if (!eski) return MAN;
  manP ||= fetch(new URL('ko-manifest.json', KOK).href, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((m) => { if (m) { MAN = m; manV = m.v; manT = Date.now(); } return MAN; }).catch(() => MAN).finally(() => { manP = null; });
  return manP;
}

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || r.headers.has('range')) return;
  let u; try { u = new URL(r.url); } catch { return; }
  if (r.mode === 'navigate') {
    const anahtar = u.origin + u.pathname;
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      try {
        const res = await fetch(r);
        if (res.ok && res.status === 200) e.waitUntil(c.put(anahtar, res.clone()).catch(() => {}));
        return res;
      } catch {
        return (await c.match(anahtar)) || (await c.match(new URL('index.html', KOK).href)) || Response.error();
      }
    })());
    return;
  }
  const site = siteDosyasi(u), depo = !site && depoDosyasi(u);
  if (!site && !depo) return;
  e.respondWith((async () => {
    const anahtar = u.origin + u.pathname;
    try {
      const c = await caches.open(CACHE);
      const hit = await c.match(anahtar);
      let ozet = '';
      if (site) {
        const m = await manifest(u.searchParams.get('v'));
        const f = m?.files?.[goreliYol(u)];
        ozet = f ? f[1] : '';
        if (hit && (!m || !f || hit.headers.get('x-ko-h') === ozet)) return hit;   // çevrimdışı / güncel
      } else if (hit) return hit;   // Storage: tazeliği launcher denetler
      const res = await fetch(r.mode === 'no-cors' ? r : new Request(u.href, { mode: 'cors', credentials: 'omit', cache: 'no-store' }));
      if (res.ok && res.status === 200 && res.type !== 'opaque') {
        const h = new Headers(res.headers);
        h.set('x-ko-h', site ? ozet : String(Math.floor(Date.parse(res.headers.get('last-modified') || '') / 1000) || 0));
        const kopya = res.clone();
        e.waitUntil(kopya.blob().then((b) => c.put(anahtar, new Response(b, { status: 200, headers: h }))).catch(() => {}));
      }
      return res;
    } catch (err) {
      const c = await caches.open(CACHE).catch(() => null);
      return (c && (await c.match(anahtar))) || fetch(r);
    }
  })());
});
