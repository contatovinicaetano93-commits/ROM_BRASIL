import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ContactRow } from '@/lib/contacts'

const sqlMock = vi.fn()

vi.mock('@/lib/db', () => ({
  getSql: () => sqlMock,
}))

function contact(id: string, name: string): ContactRow {
  return {
    id,
    name,
    phone: null,
    email: null,
    channel: 'avec',
    source: 'avec',
    status: 'importado',
    avec_client_id: null,
    notes: null,
    preferred_manicurist: null,
    preferred_hairstylist: null,
    first_contact_at: '2026-01-01T12:00:00.000Z',
    last_contact_at: '2026-01-01T12:00:00.000Z',
    created_at: '2026-01-01T12:00:00.000Z',
    anonymized_at: null,
  }
}

const ROWS = [contact('ana', 'Ana'), contact('bia', 'Beatriz'), contact('zu', 'Zuleica')]

function isTemplate(value: unknown): value is TemplateStringsArray {
  return Array.isArray(value) && 'raw' in value
}

describe('listContactsOwnedByIds — última vez antes do limite', () => {
  beforeEach(() => {
    sqlMock.mockReset()
    sqlMock.mockImplementation((first: unknown) => {
      if (!isTemplate(first)) return first
      const text = first.join(' ')
      if (/from contacts/i.test(text)) return Promise.resolve(ROWS)
      return Promise.resolve([])
    })
  })

  it('página de 2 fica com quem veio por último, não com os primeiros nomes', async () => {
    const { listContactsOwnedByIds } = await import('@/lib/contact-summary')
    const page = await listContactsOwnedByIds(['ana', 'bia', 'zu'], {
      limit: 2,
      orderBy: 'last_done',
      lastDoneAt: new Map([
        ['ana', '2026-01-01T12:00:00.000Z'],
        ['bia', '2026-06-01T12:00:00.000Z'],
        ['zu', '2026-12-01T12:00:00.000Z'],
      ]),
    })
    expect(page.total).toBe(3)
    expect(page.items.map((row) => row.id)).toEqual(['zu', 'bia'])
  })

  it('empate de data desempata pelo nome antes do corte', async () => {
    const { listContactsOwnedByIds } = await import('@/lib/contact-summary')
    const page = await listContactsOwnedByIds(['ana', 'bia', 'zu'], {
      limit: 2,
      orderBy: 'last_done',
      lastDoneAt: new Map([
        ['ana', '2026-01-01T12:00:00.000Z'],
        ['bia', '2026-12-01T12:00:00.000Z'],
        ['zu', '2026-12-01T12:00:00.000Z'],
      ]),
    })
    expect(page.items.map((row) => row.id)).toEqual(['bia', 'zu'])
  })

  it('orderBy name continua cortando o alfabeto', async () => {
    const { listContactsOwnedByIds } = await import('@/lib/contact-summary')
    const page = await listContactsOwnedByIds(['zu', 'ana', 'bia'], {
      limit: 2,
      orderBy: 'name',
    })
    expect(page.total).toBe(3)
    expect(page.items.map((row) => row.id)).toEqual(['ana', 'bia'])
  })
})
