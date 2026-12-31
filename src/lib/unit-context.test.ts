import { afterEach, describe, expect, it } from 'vitest'
import { NextRequest } from 'next/server'
import { buildAuthSession } from '@/lib/auth'
import { resolveSqlDatabaseUrl } from '@/lib/db'
import { intranetDatabaseUrlForUnit } from '@/lib/unit-db'
import { runWithUnitAls } from '@/lib/unit-als'
import { canSelectUnitScope, unitAccessTier } from '@/lib/unit-access'
import {
  resolveUnitContext,
  UnitAccessError,
  withUnitScope,
} from '@/lib/unit-context'

const ENV_KEYS = [
  'ROM_UNIFIED_UNITS',
  'ROM_PANEL',
  'NEXT_PUBLIC_ROM_PANEL',
  'DATABASE_URL',
  'UNIT_IGUATEMI_DATABASE_URL',
  'UNIT_BRASIL_DATABASE_URL',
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

afterEach(() => {
  for (const key of ENV_KEYS) {
    const prev = snap.get(key)
    if (prev === undefined) delete process.env[key]
    else process.env[key] = prev
  }
  snap.clear()
})

function req(url: string, cookie?: string) {
  return new NextRequest(url, {
    headers: cookie ? { cookie } : undefined,
  })
}

function enableUnified() {
  setEnv({
    ROM_UNIFIED_UNITS: '1',
    ROM_PANEL: 'brasil',
    NEXT_PUBLIC_ROM_PANEL: 'brasil',
    DATABASE_URL: 'postgres://brasil/db',
    UNIT_IGUATEMI_DATABASE_URL: 'postgres://iguatemi/db',
    UNIT_BRASIL_DATABASE_URL: 'postgres://brasil/db',
  })
}

describe('unitAccessTier', () => {
  it('classifica backoffice, gestor, profissional e recepção', () => {
    expect(unitAccessTier(buildAuthSession('a', 'admin'))).toBe('backoffice')
    expect(unitAccessTier(buildAuthSession('f', 'financeiro'))).toBe('backoffice')
    expect(unitAccessTier(buildAuthSession('e', 'estoque'))).toBe('backoffice')
    expect(unitAccessTier(buildAuthSession('m', 'mkt'))).toBe('backoffice')
    expect(
      unitAccessTier(buildAuthSession('rh', 'staff', { modules: ['folha'], flowRole: 'admin_rh' })),
    ).toBe('backoffice')
    expect(
      unitAccessTier(buildAuthSession('g', 'staff', { modules: ['dashboard'] })),
    ).toBe('unit_manager')
    expect(
      unitAccessTier(
        buildAuthSession('p', 'staff', { professionalName: 'Ana Pro', employeeId: 'e1' }),
      ),
    ).toBe('professional')
    expect(unitAccessTier(buildAuthSession('r', 'staff'))).toBe('unit_locked')
    expect(canSelectUnitScope(buildAuthSession('g', 'staff', { modules: ['dashboard'] }))).toBe(
      false,
    )
  })
})

describe('resolveUnitContext', () => {
  it('com flag desligada ignora seletor e permanece no painel do deploy', () => {
    setEnv({
      ROM_UNIFIED_UNITS: undefined,
      ROM_PANEL: 'brasil',
      DATABASE_URL: 'postgres://brasil/db',
    })
    const session = buildAuthSession('admin', 'admin', { homeUnit: 'brasil' })
    const ctx = resolveUnitContext(req('http://local/api/schedule?unit=iguatemi'), session)
    expect(ctx.enabled).toBe(false)
    expect(ctx.dataUnit).toBe('brasil')
    expect(ctx.canSelect).toBe(false)
  })

  it('backoffice escolhe Iguatemi pelo query, header ou cookie', () => {
    enableUnified()
    const session = buildAuthSession('admin', 'admin', { homeUnit: 'brasil' })
    expect(
      resolveUnitContext(req('http://local/api/schedule?unit=iguatemi'), session).dataUnit,
    ).toBe('iguatemi')
    const headerReq = new NextRequest('http://local/api/schedule', {
      headers: { 'x-rom-unit': 'iguatemi' },
    })
    expect(resolveUnitContext(headerReq, session).dataUnit).toBe('iguatemi')
    expect(
      resolveUnitContext(req('http://local/api/schedule', 'rom_unit_scope=all'), session).selection,
    ).toBe('all')
  })

  it('gestor e profissional não leem a outra unidade mesmo adulterando o pedido', () => {
    enableUnified()
    const manager = buildAuthSession('gestora', 'staff', {
      homeUnit: 'brasil',
      modules: ['dashboard'],
    })
    const professional = buildAuthSession('pro', 'staff', {
      homeUnit: 'brasil',
      professionalName: 'Ana Pro',
      employeeId: 'emp-1',
    })
    const tampered = [
      req('http://local/api/contacts?unit=iguatemi'),
      req('http://local/api/schedule?unidade=iguatemi'),
      req('http://local/api/estoque/kpis', 'rom_unit_scope=iguatemi'),
      new NextRequest('http://local/api/contacts', { headers: { 'x-rom-unit': 'all' } }),
    ]
    for (const session of [manager, professional]) {
      for (const request of tampered) {
        expect(() => resolveUnitContext(request, session)).toThrow(UnitAccessError)
      }
    }
  })

  it('gestor do Iguatemi permanece no Iguatemi', () => {
    enableUnified()
    const manager = buildAuthSession('gestora-ig', 'staff', {
      homeUnit: 'iguatemi',
      modules: ['dashboard'],
    })
    const ctx = resolveUnitContext(req('http://local/api/schedule'), manager)
    expect(ctx.dataUnit).toBe('iguatemi')
    expect(() =>
      resolveUnitContext(req('http://local/api/schedule?unit=brasil'), manager),
    ).toThrow(UnitAccessError)
  })
})

describe('intranetDatabaseUrlForUnit', () => {
  it('prefere INTRANET_DATABASE_URL ao alias do salão na unidade local', () => {
    expect(
      intranetDatabaseUrlForUnit('brasil', {
        ROM_PANEL: 'brasil',
        UNIT_BRASIL_DATABASE_URL: 'postgres://salon-alias/db',
        INTRANET_DATABASE_URL: 'postgres://intranet/db',
        DATABASE_URL: 'postgres://salon/db',
      }),
    ).toBe('postgres://intranet/db')
  })

  it('usa alias de intranet da unidade quando existir', () => {
    expect(
      intranetDatabaseUrlForUnit('iguatemi', {
        ROM_PANEL: 'brasil',
        UNIT_IGUATEMI_INTRANET_DATABASE_URL: 'postgres://ig-intranet/db',
        UNIT_IGUATEMI_DATABASE_URL: 'postgres://ig-salon/db',
      }),
    ).toBe('postgres://ig-intranet/db')
  })
})

describe('getSql segue o ALS da unidade', () => {
  it('no modo unificado abre o banco da unidade ativa, não o DATABASE_URL do deploy', () => {
    enableUnified()
    const url = runWithUnitAls(
      { dataUnit: 'iguatemi', selection: 'iguatemi', homeUnit: 'brasil' },
      () => resolveSqlDatabaseUrl(),
    )
    expect(url).toBe('postgres://iguatemi/db')
  })

  it('com flag desligada continua no DATABASE_URL mesmo com ALS', () => {
    setEnv({
      ROM_UNIFIED_UNITS: undefined,
      DATABASE_URL: 'postgres://brasil/db',
      UNIT_IGUATEMI_DATABASE_URL: 'postgres://iguatemi/db',
    })
    const url = runWithUnitAls(
      { dataUnit: 'iguatemi', selection: 'iguatemi', homeUnit: 'brasil' },
      () => resolveSqlDatabaseUrl(),
    )
    expect(url).toBe('postgres://brasil/db')
  })
})

describe('withUnitScope', () => {
  it('executa o handler já com a unidade resolvida', async () => {
    enableUnified()
    const session = buildAuthSession('admin', 'admin', { homeUnit: 'brasil' })
    const seen = await withUnitScope(
      req('http://local/api/schedule?unit=iguatemi'),
      session,
      async (ctx) => {
        expect(ctx.dataUnit).toBe('iguatemi')
        return resolveSqlDatabaseUrl()
      },
    )
    expect(seen).toBe('postgres://iguatemi/db')
  })
})
