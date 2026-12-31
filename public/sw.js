/* ROM intranet — service worker. Não cacheia /api nem HTML autenticado. */
const CACHE_SHELL = 'rom-shell-v1'
const OFFLINE_URL = '/offline'
const PRECACHE_URLS = [
  OFFLINE_URL,
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
]
const OFFLINE_HTML = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/>
  <meta name="theme-color" content="#efeae2"/>
  <title>ROM · Sem conexão</title>
  <style>
    body{margin:0;min-height:100dvh;display:flex;align-items:center;justify-content:center;background:#efeae2;color:#141210;font-family:system-ui,sans-serif;padding:1.25rem}
    main{max-width:24rem;width:100%;background:#fff;border:1px solid #cfc5b8;border-radius:1rem;padding:1.5rem;text-align:center}
    p.k{margin:0;font-size:.65rem;letter-spacing:.25em;text-transform:uppercase;color:#8f6a38}
    h1{margin:.5rem 0 0;font-size:1.25rem}
    p{margin:.5rem 0 0;color:#4f4840;font-size:.9rem;line-height:1.45}
    a{display:inline-flex;margin-top:1.5rem;width:100%;justify-content:center;background:#141210;color:#efeae2;text-decoration:none;border-radius:.75rem;padding:.75rem 1rem;font-size:.9rem;font-weight:600}
  </style>
</head>
<body>
  <main>
    <p class="k">ROM</p>
    <h1>Sem conexão</h1>
    <p>A intranet precisa de internet para abrir os dados da unidade. Quando a rede voltar, tente de novo.</p>
    <a href="/">Tentar novamente</a>
  </main>
</body>
</html>`

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_SHELL)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_SHELL).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

function classify(request) {
  const method = request.method.toUpperCase()
  if (method !== 'GET' && method !== 'HEAD') return 'bypass'

  let path = '/'
  try {
    path = new URL(request.url).pathname
  } catch {
    return 'bypass'
  }

  if (path.startsWith('/api/')) return 'network-only'
  if (path.startsWith('/ingest')) return 'bypass'
  if (path === '/sw.js' || path === '/manifest.webmanifest' || path === '/manifest.json') {
    return 'network-only'
  }
  if (path === '/offline' || path.startsWith('/icons/') || path.startsWith('/splash/')) {
    return 'precache'
  }
  if (
    path.startsWith('/_next/static/') ||
    path.startsWith('/intranet/') ||
    path === '/icon' ||
    path === '/apple-icon'
  ) {
    return 'static'
  }
  if (request.mode === 'navigate' || request.destination === 'document') return 'navigation'
  return 'network-only'
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  let url
  try {
    url = new URL(request.url)
  } catch {
    return
  }
  if (url.origin !== self.location.origin) return

  const kind = classify(request)
  if (kind === 'bypass' || kind === 'network-only') return

  if (kind === 'navigation') {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(OFFLINE_HTML, {
            status: 503,
            headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
          }),
      ),
    )
    return
  }

  if (kind === 'precache' || kind === 'static') {
    event.respondWith(
      caches.open(CACHE_SHELL).then(async (cache) => {
        const cached = await cache.match(request)
        const network = fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === 'basic') {
              cache.put(request, response.clone())
            }
            return response
          })
          .catch(() => cached)
        return cached || network
      }),
    )
  }
})

self.addEventListener('push', (event) => {
  let payload = { title: 'ROM', body: 'Você tem um aviso novo.', href: '/' }
  try {
    if (event.data) {
      const parsed = event.data.json()
      payload = {
        title: typeof parsed.title === 'string' && parsed.title ? parsed.title : payload.title,
        body: typeof parsed.body === 'string' && parsed.body ? parsed.body : payload.body,
        href:
          typeof parsed.href === 'string' && parsed.href.startsWith('/') && !parsed.href.startsWith('//')
            ? parsed.href
            : '/',
      }
    }
  } catch {
    const text = event.data ? event.data.text() : ''
    if (text) payload.body = text
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-96.png',
      data: { href: payload.href },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const rawHref = event.notification.data && event.notification.data.href ? event.notification.data.href : '/'
  const href = typeof rawHref === 'string' && rawHref.startsWith('/') && !rawHref.startsWith('//') ? rawHref : '/'
  const target = new URL(href, self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          client.navigate(target)
          return client.focus()
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(target)
      return undefined
    }),
  )
})
