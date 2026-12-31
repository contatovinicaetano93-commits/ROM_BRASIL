import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { classifyServiceWorkerRequest, shouldCacheResponse } from './cache-policy'

describe('classifyServiceWorkerRequest', () => {
  it('nunca cacheia API autenticada', () => {
    const kind = classifyServiceWorkerRequest({
      method: 'GET',
      url: 'https://rom-club.vercel.app/api/auth/session',
    })
    expect(kind).toBe('network-only')
    expect(shouldCacheResponse(kind)).toBe(false)
  })

  it('navegação vai à rede e cai no fallback offline', () => {
    const kind = classifyServiceWorkerRequest({
      method: 'GET',
      url: 'https://rom-club.vercel.app/hoje',
      mode: 'navigate',
      destination: 'document',
    })
    expect(kind).toBe('navigation')
    expect(shouldCacheResponse(kind)).toBe(false)
  })

  it('permite cache só de estáticos públicos', () => {
    expect(
      shouldCacheResponse(
        classifyServiceWorkerRequest({
          method: 'GET',
          url: 'https://rom-club.vercel.app/_next/static/chunks/app.js',
        }),
      ),
    ).toBe(true)
    expect(
      shouldCacheResponse(
        classifyServiceWorkerRequest({
          method: 'GET',
          url: 'https://rom-club.vercel.app/icons/icon-192.png',
        }),
      ),
    ).toBe(true)
  })

  it('ignora POST e analytics', () => {
    expect(
      classifyServiceWorkerRequest({
        method: 'POST',
        url: 'https://rom-club.vercel.app/api/auth/login',
      }),
    ).toBe('bypass')
    expect(
      classifyServiceWorkerRequest({
        method: 'GET',
        url: 'https://rom-club.vercel.app/ingest/e',
      }),
    ).toBe('bypass')
  })
})

describe('public/sw.js', () => {
  const source = readFileSync(join(process.cwd(), 'public/sw.js'), 'utf8')

  it('não grava HTML autenticado nem /api no Cache Storage', () => {
    expect(source).toContain("path.startsWith('/api/')")
    expect(source).toContain("kind === 'navigation'")
    expect(source).not.toMatch(/cache\.put\([^)]*navigate/)
  })

  it('tem fetch handler, fallback offline e push', () => {
    expect(source).toContain("addEventListener('fetch'")
    expect(source).toContain("'/offline'")
    expect(source).toContain('OFFLINE_HTML')
    expect(source).toContain("addEventListener('push'")
    expect(source).toContain("addEventListener('notificationclick'")
  })
})
