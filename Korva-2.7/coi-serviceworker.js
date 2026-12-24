// Lightweight COOP/COEP service worker shim for static hosts (e.g. GitHub Pages)
// that do not support custom HTTP response headers.
if (typeof window === 'undefined') {
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
  self.addEventListener('fetch', e => {
    const req = e.request;
    if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') return;
    e.respondWith(
      fetch(req).then(res => {
        if (res.status === 0) return res;
        const headers = new Headers(res.headers);
        headers.set('Cross-Origin-Opener-Policy', 'same-origin');
        headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
        return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
      }).catch(() => fetch(req))
    );
  });
} else if (!window.crossOriginIsolated && 'serviceWorker' in navigator && location.protocol === 'https:') {
  const reloadOnce = () => {
    if (!sessionStorage.getItem('korva-coi-reloaded')) {
      sessionStorage.setItem('korva-coi-reloaded', '1');
      location.reload();
    }
  };
  navigator.serviceWorker.register('./coi-serviceworker.js').then(reg => {
    if (reg.active && !navigator.serviceWorker.controller) return reloadOnce();
    const watch = w => w && w.addEventListener('statechange', () => { if (w.state === 'activated') reloadOnce(); });
    watch(reg.installing || reg.waiting);
    reg.addEventListener('updatefound', () => watch(reg.installing));
  }).catch(() => {});
}
