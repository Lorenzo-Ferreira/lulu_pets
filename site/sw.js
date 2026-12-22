// Parte do aplicativo que roda por trás da página: recebe as notificações e
// mostra um aviso quando falta internet.
//
// O app é o próprio site: páginas, preços e horários vêm SEMPRE da internet.
// Só imagens, letras e a página "sem internet" ficam guardadas no aparelho,
// para nunca mostrar um horário que já foi ocupado.
const VERSAO = 'lulu-20261222b';
const SEM_INTERNET = '/offline/';
const GUARDAR = [SEM_INTERNET, '/css/estilos.css?v=20261222b', '/img/logo.svg', '/img/recortes/gatinho.webp',
  '/fontes/bagel-fat-one.woff2', '/fontes/rubik.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(GUARDAR)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((nomes) => Promise.all(nomes.filter((n) => n !== VERSAO).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;

  if (request.mode === 'navigate') {
    e.respondWith(fetch(request).catch(() => caches.match(SEM_INTERNET)));
    return;
  }
  if (/^\/(img|fontes)\//.test(url.pathname)) {
    // Mostra a cópia guardada e busca a nova para a próxima vez.
    e.respondWith(caches.open(VERSAO).then(async (c) => {
      const guardada = await c.match(request);
      const nova = fetch(request).then((r) => { if (r.status === 200) c.put(request, r.clone()); return r; });
      if (guardada) { nova.catch(() => {}); return guardada; }
      return nova;
    }));
    return;
  }
  if (url.pathname.startsWith('/css/')) e.respondWith(fetch(request).catch(async () => (await caches.match(request)) || Response.error()));
});

// ---------- Notificações ----------
self.addEventListener('push', (e) => {
  let a = {};
  try { a = e.data.json(); } catch { /* aviso sem texto */ }
  e.waitUntil(self.registration.showNotification(a.titulo || 'LuLu Pets', {
    body: a.texto || '', tag: a.tag, renotify: !!a.tag, lang: 'pt-BR',
    icon: '/img/icone-192.png', badge: '/img/icone-aviso.png',
    data: { url: a.url },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const destino = new URL(e.notification.data?.url || '/app/', location.origin);
  if (destino.origin !== location.origin) return;
  e.waitUntil((async () => {
    const [aberta] = await self.clients.matchAll({ type: 'window' });
    if (aberta) {
      try { await aberta.focus(); await aberta.navigate(destino.href); return; } catch { /* abre outra */ }
    }
    await self.clients.openWindow(destino.href);
  })());
});
