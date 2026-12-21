/* GEMB — guarda o aplicativo no aparelho para funcionar sem internet.
   Estratégia: a página sempre tenta a rede primeiro, para que uma versão
   nova chegue assim que houver conexão. Sem rede, usa o que está guardado. */
const CACHE = 'gemb-v2';
const ESSENCIAIS = ['./', './index.html', './icone-192.png', './icone-512.png', './manifest.webmanifest'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ESSENCIAIS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const ehFonte = url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com';

  /* Fontes: valem para sempre. Usa o guardado e atualiza por trás. */
  if (ehFonte) {
    e.respondWith(
      caches.match(req).then(guardado => {
        const rede = fetch(req).then(r => {
          if (r && (r.ok || r.type === 'opaque')) caches.open(CACHE).then(c => c.put(req, r.clone()));
          return r;
        }).catch(() => guardado);
        return guardado || rede;
      })
    );
    return;
  }

  if (url.origin !== location.origin) return;

  /* Páginas e arquivos da casa: rede primeiro, para nunca ficar numa versão velha. */
  e.respondWith(
    fetch(req)
      .then(r => {
        if (r && r.ok) {
          const copia = r.clone();
          caches.open(CACHE).then(c => c.put(req, copia));
        }
        return r;
      })
      .catch(() => caches.match(req).then(g => g || caches.match('./index.html')))
  );
});
