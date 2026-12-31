import type { NextRequest } from 'next/server'
import type { AuthSession } from '@/lib/auth'
import { parseRomPanelId, type RomPanelId } from '@/lib/brand'
import { runWithUnitAls, unitScopedCacheKey, type UnitScopeSelection } from '@/lib/unit-als'
import { canReadConsolidated, canSelectUnitScope, unitAccessTier } from '@/lib/unit-access'
import { salonDatabaseUrlForUnit, unitDatabaseConfigured } from '@/lib/unit-db'
import { isUnifiedUnitsEnabled } from '@/lib/unit-mode'

export const UNIT_SCOPE_COOKIE = 'rom_unit_scope'

export type { UnitScopeSelection }

export interface ResolvedUnitContext {
  enabled: boolean
  homeUnit: RomPanelId
  selection: UnitScopeSelection
  /** Unidade efetiva para leitura operacional (nunca `all`). */
  dataUnit: RomPanelId
  canSelect: boolean
  canConsolidate: boolean
  tier: ReturnType<typeof unitAccessTier>
  allowedSelections: UnitScopeSelection[]
}

export class UnitAccessError extends Error {
  readonly status: number
  constructor(message: string, status = 403) {
    super(message)
    this.name = 'UnitAccessError'
    this.status = status
  }
}

export function parseUnitScopeSelection(raw: string | null | undefined): UnitScopeSelection | null {
  if (!raw) return null
  const v = raw.trim().toLowerCase()
  if (v === 'all' || v === 'todas' || v === 'consolidado') return 'all'
  if (v === 'brasil' || v === 'iguatemi' || v === 'iguatuemi') return parseRomPanelId(v)
  return null
}

export function homeUnitFromSession(
  session: AuthSession,
  env: Record<string, string | undefined> = process.env,
): RomPanelId {
  if (session.homeUnit === 'brasil' || session.homeUnit === 'iguatemi') return session.homeUnit
  return parseRomPanelId(env.ROM_PANEL ?? env.NEXT_PUBLIC_ROM_PANEL)
}

function requestedSelection(req: NextRequest): UnitScopeSelection | null {
  const fromQuery = parseUnitScopeSelection(
    req.nextUrl.searchParams.get('unit') ?? req.nextUrl.searchParams.get('unidade'),
  )
  if (fromQuery) return fromQuery
  const fromHeader = parseUnitScopeSelection(req.headers.get('x-rom-unit'))
  if (fromHeader) return fromHeader
  return parseUnitScopeSelection(req.cookies.get(UNIT_SCOPE_COOKIE)?.value)
}

export function allowedSelectionsFor(session: AuthSession): UnitScopeSelection[] {
  const home = homeUnitFromSession(session)
  if (!isUnifiedUnitsEnabled() || !canSelectUnitScope(session)) return [home]
  return ['brasil', 'iguatemi', 'all']
}

/**
 * Resolve a unidade a partir da sessão. Query/header/cookie só valem para backoffice.
 * Pedido adulterado de gestor/profissional é recusado (403), nunca redirecionado em silêncio
 * para a outra unidade.
 */
export function resolveUnitContext(
  req: NextRequest,
  session: AuthSession,
): ResolvedUnitContext {
  const homeUnit = homeUnitFromSession(session)
  const tier = unitAccessTier(session)
  const canSelect = isUnifiedUnitsEnabled() && canSelectUnitScope(session)
  const canConsolidate = isUnifiedUnitsEnabled() && canReadConsolidated(session)
  const allowedSelections = allowedSelectionsFor(session)

  if (!isUnifiedUnitsEnabled()) {
    return {
      enabled: false,
      homeUnit,
      selection: homeUnit,
      dataUnit: homeUnit,
      canSelect: false,
      canConsolidate: false,
      tier,
      allowedSelections,
    }
  }

  const requested = requestedSelection(req)
  if (requested && !canSelect) {
    if (requested !== homeUnit) {
      throw new UnitAccessError('Unidade não permitida para este acesso', 403)
    }
  }

  let selection: UnitScopeSelection = homeUnit
  if (canSelect && requested) selection = requested
  if (selection === 'all' && !canConsolidate) {
    throw new UnitAccessError('Visão consolidada restrita ao backoffice', 403)
  }

  const dataUnit: RomPanelId = selection === 'all' ? homeUnit : selection
  if (dataUnit !== homeUnit && !canSelect) {
    throw new UnitAccessError('Unidade não permitida para este acesso', 403)
  }
  if (!unitDatabaseConfigured(dataUnit) && dataUnit !== homeUnit) {
    throw new UnitAccessError('Banco da unidade selecionada não configurado', 503)
  }

  return {
    enabled: true,
    homeUnit,
    selection,
    dataUnit,
    canSelect,
    canConsolidate,
    tier,
    allowedSelections,
  }
}

export async function withUnitScope<T>(
  req: NextRequest,
  session: AuthSession,
  fn: (ctx: ResolvedUnitContext) => Promise<T>,
  opts?: { allowAll?: boolean },
): Promise<T> {
  const ctx = resolveUnitContext(req, session)
  if (ctx.selection === 'all' && !opts?.allowAll) {
    // Rotas operacionais com "Todas" leem a unidade de casa — consolidado tem endpoint próprio.
    const operational: ResolvedUnitContext = { ...ctx, dataUnit: ctx.homeUnit }
    if (!operational.enabled) return fn(operational)
    return runWithUnitAls(
      { dataUnit: operational.dataUnit, selection: operational.selection, homeUnit: operational.homeUnit },
      () => fn(operational),
    )
  }
  if (!ctx.enabled) return fn(ctx)
  if (ctx.selection === 'all' && opts?.allowAll) {
    return runWithUnitAls(
      { dataUnit: null, selection: 'all', homeUnit: ctx.homeUnit },
      () => fn(ctx),
    )
  }
  return runWithUnitAls(
    { dataUnit: ctx.dataUnit, selection: ctx.selection, homeUnit: ctx.homeUnit },
    () => fn(ctx),
  )
}

export async function runForUnit<T>(unit: RomPanelId, fn: () => Promise<T>): Promise<T> {
  if (!salonDatabaseUrlForUnit(unit) && unit !== deploymentFallback()) {
    throw new UnitAccessError('Banco da unidade não configurado', 503)
  }
  return runWithUnitAls({ dataUnit: unit, selection: unit, homeUnit: unit }, fn)
}

function deploymentFallback(): RomPanelId {
  return parseRomPanelId(process.env.ROM_PANEL ?? process.env.NEXT_PUBLIC_ROM_PANEL)
}

export { unitScopedCacheKey }

export function unitContextPublicPayload(ctx: ResolvedUnitContext) {
  return {
    enabled: ctx.enabled,
    home_unit: ctx.homeUnit,
    selection: ctx.selection,
    data_unit: ctx.dataUnit,
    can_select: ctx.canSelect,
    can_consolidate: ctx.canConsolidate,
    tier: ctx.tier,
    allowed_selections: ctx.allowedSelections,
  }
}
