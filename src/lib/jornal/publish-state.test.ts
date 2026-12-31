import { describe, expect, it } from 'vitest'
import { nextJornalPublishedAt } from '@/lib/jornal'

describe('nextJornalPublishedAt', () => {
  it('não publica rascunho quando o PATCH omite publish', () => {
    expect(nextJornalPublishedAt(null, undefined, '2026-12-31T00:00:00.000Z')).toBeNull()
  })

  it('publica só com publish true e despublica com false', () => {
    expect(nextJornalPublishedAt(null, true, '2026-12-31T00:00:00.000Z')).toBe(
      '2026-12-31T00:00:00.000Z',
    )
    expect(nextJornalPublishedAt('2026-12-01T00:00:00.000Z', false)).toBeNull()
    expect(nextJornalPublishedAt('2026-12-01T00:00:00.000Z', undefined)).toBe(
      '2026-12-01T00:00:00.000Z',
    )
  })
})
