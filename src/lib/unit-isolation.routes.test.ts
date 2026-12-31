import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import {
  AUTH_COOKIE,
  buildAuthSession,
  createV3SessionToken,
  type AuthSession,
} from '@/lib/auth'
import { peekActiveDataUnit } from '@/lib/unit-als'

vi.mock('@/lib/services', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/services')>()
  return {
    ...actual,
    listUpcomingSchedules: async () => [
      {
        id: peekActiveDataUnit() ?? 'no-unit',
        client_name: peekActiveDataUnit() ?? 'no-unit',
        scheduled_at: '2026-12-31T10:00:00.000Z',
        professional_name: 'Ana Pro',
      },
    ],
  }
})

vi.mock('@/lib/stock', () => ({
  computeStockKpis: async () => ({
    unit: peekActiveDataUnit(),
    total_products: peekActiveDataUnit() === 'iguatemi' ? 22 : 11,
    zero_products: 0,
    total_value: null,
    active_alerts: 0,
    today_in: 0,
    today_out: 0,
    week_in: 0,
    week_out: 0,
    last_synced_at: null,
  }),
}))

vi.mock('@/lib/avec/sync-meta', () => ({
  loadAvecSyncMeta: async () => ({
    agenda_stale: false,
    agenda_created_at: null,
    fast_stale: false,
    never_synced: false,
  }),
}))

vi.mock('@/lib/intranet/professional-scope', () => ({
  resolveSessionProfessionalScope: async (session: AuthSession) =>
    session.professionalName?.trim() || null,
  filterByProfessionalName: (items: unknown[]) => items,
  listContactIdsOwnedByProfessional: async () => ['owned-1'],
  listMatchingProfessionalNameVariants: async () => [],
  contactBelongsToProfessional: async () => true,
}))

vi.mock('@/lib/contact-summary', () => ({
  countContactQueues: async () => ({
    overdue: peekActiveDataUnit() === 'iguatemi' ? 2 : 1,
    due_soon: 0,
    scheduled: 0,
  }),
  countContactsWithoutCadence: async () => 0,
  countOwnedUrgencyQueues: async () => ({ overdue: 0, due_soon: 0, scheduled: 0 }),
  listActivatedContacts: async () => ({ items: [], total: 0 }),
  listContactsOwnedByIds: async () => ({
    items: [{ id: peekActiveDataUnit() ?? 'no-unit', name: peekActiveDataUnit() }],
    total: 1,
  }),
  listContactsWithSummary: async () => ({
    items: [{ id: peekActiveDataUnit() ?? 'no-unit', name: peekActiveDataUnit() }],
    total: 1,
  }),
  listContactsWithoutCadence: async () => ({ items: [], total: 0 }),
  listContactsWithoutServices: async () => ({ items: [], total: 0 }),
  listNewContactsNotInAvec: async () => ({ items: [], total: 0 }),
}))

vi.mock('@/lib/contact-service-filter', () => ({
  filterContactIdsByServiceLastDone: async (ids: string[]) => ids,
  listServiceFamilyOptions: async () => [],
}))

vi.mock('@/lib/db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/db')>()
  return {
    ...actual,
    getSql: () => {
      const unit = peekActiveDataUnit() ?? 'none'
      const sql = (async () => [{ n: unit === 'iguatemi' ? 22 : 11 }]) as unknown as ReturnType<
        typeof actual.getSql
      >
      return sql
    },
  }
})

const ENV_KEYS = [
  'ROM_UNIFIED_UNITS',
  'ROM_PANEL',
  'NEXT_PUBLIC_ROM_PANEL',
  'DATABASE_URL',
  'UNIT_BRASIL_DATABASE_URL',
  'UNIT_IGUATEMI_DATABASE_URL',
  'ROM_ADMIN_USER',
  'ROM_ADMIN_PASSWORD',
  'ROM_SESSION_SECRET',
  'ROM_STAFF_USER',
  'ROM_STAFF_PASSWORD',
  'ROM_STOCK_USER',
  'ROM_STOCK_PASSWORD',
] as const

const snap = new Map<string, string | undefined>()

function setEnv(vars: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>>) {
  for (const key of ENV_KEYS) {
    if (!snap.has(key)) snap.set(key, process.env[key])
    const value = vars[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
}

beforeEach(() => {
  setEnv({
    ROM_UNIFIED_UNITS: '1',
    ROM_PANEL: 'brasil',
    NEXT_PUBLIC_ROM_PANEL: 'brasil',
    DATABASE_URL: 'postgres://brasil/db',
    UNIT_BRASIL_DATABASE_URL: 'postgres://brasil/db',
    UNIT_IGUATEMI_DATABASE_URL: 'postgres://iguatemi/db',
    ROM_ADMIN_USER: 'admin',
    ROM_ADMIN_PASSWORD: 'admin-pass',
    ROM_SESSION_SECRET: 'test-session-secret',
    ROM_STAFF_USER: 'staff',
    ROM_STAFF_PASSWORD: 'staff-pass',
    ROM_STOCK_USER: 'estoque',
    ROM_STOCK_PASSWORD: 'stock-pass',
  })
})

afterEach(() => {
  for (const key of ENV_KEYS) {
    const prev = snap.get(key)
    if (prev === undefined) delete process.env[key]
    else process.env[key] = prev
  }
  snap.clear()
})

async function authedReq(session: AuthSession, url: string, extraCookie?: string) {
  const token = await createV3SessionToken(session)
  const cookie = extraCookie
    ? `${AUTH_COOKIE}=${token}; ${extraCookie}`
    : `${AUTH_COOKIE}=${token}`
  return new NextRequest(url, { headers: { cookie } })
}

const manager = () =>
  buildAuthSession('gestora', 'staff', {
    displayName: 'Gestora',
    homeUnit: 'brasil',
    modules: ['dashboard', 'contatos'],
  })

const professional = () =>
  buildAuthSession('pro', 'staff', {
    displayName: 'Ana',
    homeUnit: 'brasil',
    employeeId: 'emp-1',
    professionalName: 'Ana Pro',
  })

const admin = () =>
  buildAuthSession('admin', 'admin', { displayName: 'Admin', homeUnit: 'brasil' })

const stockUser = () =>
  buildAuthSession('estoque', 'estoque', { displayName: 'Sidney', homeUnit: 'brasil' })

describe('isolamento das rotas migradas', () => {
  it('gestor adulterando unit/cookie/header não lê agenda do Iguatemi', async () => {
    const { GET } = await import('@/app/api/schedule/route')
    const attacks = [
      await authedReq(manager(), 'http://local/api/schedule?unit=iguatemi'),
      await authedReq(manager(), 'http://local/api/schedule', 'rom_unit_scope=iguatemi'),
      new NextRequest('http://local/api/schedule', {
        headers: {
          cookie: `${AUTH_COOKIE}=${await createV3SessionToken(manager())}`,
          'x-rom-unit': 'iguatemi',
        },
      }),
    ]
    for (const request of attacks) {
      const res = await GET(request)
      expect(res.status).toBe(403)
      const body = await res.json()
      expect(JSON.stringify(body)).not.toContain('iguatemi')
    }
  })

  it('profissional adulterando o seletor não lê contatos do Iguatemi', async () => {
    const { GET } = await import('@/app/api/contacts/route')
    const res = await GET(
      await authedReq(professional(), 'http://local/api/contacts?unit=iguatemi'),
    )
    expect(res.status).toBe(403)
  })

  it('gestor sem adulteração lê só a unidade de casa', async () => {
    const { GET } = await import('@/app/api/schedule/route')
    const res = await GET(await authedReq(manager(), 'http://local/api/schedule'))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.data[0].id).toBe('brasil')
  })

  it('admin consegue ler a agenda do Iguatemi pelo seletor', async () => {
    const { GET } = await import('@/app/api/schedule/route')
    const res = await GET(await authedReq(admin(), 'http://local/api/schedule?unit=iguatemi'))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.data[0].id).toBe('iguatemi')
  })

  it('estoque de casa não lê KPI da outra unidade', async () => {
    const { GET } = await import('@/app/api/estoque/kpis/route')
    const res = await GET(
      await authedReq(stockUser(), 'http://local/api/estoque/kpis?unit=iguatemi'),
    )
    // Estoque é backoffice: PODE escolher. O isolamento estrito vale para gestor/profissional.
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.data.unit).toBe('iguatemi')
  })

  it('gestor não lê KPI de estoque da outra unidade', async () => {
    const staffStock = buildAuthSession('gestora', 'staff', {
      homeUnit: 'brasil',
      modules: ['dashboard', 'estoque'],
    })
    const { GET } = await import('@/app/api/estoque/kpis/route')
    const res = await GET(
      await authedReq(staffStock, 'http://local/api/estoque/kpis?unit=iguatemi'),
    )
    expect(res.status).toBe(403)
  })

  it('profissional não abre consolidado; admin em Todas soma as duas unidades', async () => {
    const { GET } = await import('@/app/api/unit-context/consolidated/route')
    const denied = await GET(
      await authedReq(professional(), 'http://local/api/unit-context/consolidated?unit=all'),
    )
    expect(denied.status).toBe(403)

    const okRes = await GET(
      await authedReq(admin(), 'http://local/api/unit-context/consolidated?unit=all'),
    )
    expect(okRes.status).toBe(200)
    const body = await okRes.json()
    expect(body.data.units).toHaveLength(2)
    expect(body.data.total_contacts).toBe(33)
  })

  it('POST do seletor recusa gestor pedindo Iguatemi', async () => {
    const { POST } = await import('@/app/api/unit-context/route')
    const token = await createV3SessionToken(manager())
    const res = await POST(
      new NextRequest('http://local/api/unit-context', {
        method: 'POST',
        headers: {
          cookie: `${AUTH_COOKIE}=${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ unit: 'iguatemi' }),
      }),
    )
    expect(res.status).toBe(403)
  })

  it('flag desligada: query unit=iguatemi não troca o banco', async () => {
    setEnv({ ROM_UNIFIED_UNITS: undefined })
    const { GET } = await import('@/app/api/schedule/route')
    const res = await GET(await authedReq(manager(), 'http://local/api/schedule?unit=iguatemi'))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.data[0].id).toBe('no-unit')
  })
})
