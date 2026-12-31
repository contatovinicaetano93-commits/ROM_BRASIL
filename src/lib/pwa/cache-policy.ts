/**
 * Política de cache do service worker.
 * HTML autenticado e `/api/*` nunca entram no Cache Storage — o Cache API é
 * por origem, não por usuário; cachear isso vazaria sessão entre contas no
 * mesmo aparelho.
 */

export type SwRequestKind = 'bypass' | 'precache' | 'static' | 'navigation' | 'network-only'

const STATIC_PREFIXES = ['/_next/static/', '/icons/', '/splash/', '/intranet/']

export function classifyServiceWorkerRequest(input: {
  method: string
  url: string
  mode?: string
  destination?: string
}): SwRequestKind {
  const method = input.method.toUpperCase()
  if (method !== 'GET' && method !== 'HEAD') return 'bypass'

  let parsed: URL
  try {
    parsed = new URL(input.url, 'https://rom.local')
  } catch {
    return 'bypass'
  }

  const path = parsed.pathname

  if (path.startsWith('/api/')) return 'network-only'
  if (path.startsWith('/ingest')) return 'bypass'
  if (path === '/sw.js' || path === '/manifest.webmanifest' || path === '/manifest.json') {
    return 'network-only'
  }

  if (path === '/offline' || path.startsWith('/icons/') || path.startsWith('/splash/')) {
    return 'precache'
  }

  if (STATIC_PREFIXES.some((prefix) => path.startsWith(prefix))) return 'static'
  if (
    path === '/icon' ||
    path.startsWith('/icon?') ||
    path === '/apple-icon' ||
    path.startsWith('/apple-icon?')
  ) {
    return 'static'
  }

  const isNavigation = input.mode === 'navigate' || input.destination === 'document'
  if (isNavigation) return 'navigation'

  return 'network-only'
}

export function shouldCacheResponse(kind: SwRequestKind): boolean {
  switch (kind) {
    case 'precache':
    case 'static':
      return true
    case 'bypass':
    case 'navigation':
    case 'network-only':
      return false
    default: {
      const _never: never = kind
      return _never
    }
  }
}
