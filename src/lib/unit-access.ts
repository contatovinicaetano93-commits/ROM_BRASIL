import type { AuthSession } from '@/lib/auth'
import type { FlowRole } from '@/lib/flow/types'

export type UnitAccessTier = 'backoffice' | 'unit_manager' | 'unit_locked' | 'professional'

/**
 * Backoffice pode escolher Brasil, Iguatemi ou Todas.
 * A sessão ainda não carrega o pacote de cargo: o recorte usa papel, módulos,
 * flow_role e vínculo Avec.
 */
export function unitAccessTier(session: AuthSession): UnitAccessTier {
  if (session.professionalName?.trim()) return 'professional'

  const role = session.role
  if (role === 'admin' || role === 'financeiro' || role === 'estoque' || role === 'mkt') {
    return 'backoffice'
  }

  const flowRole: FlowRole | null = session.flowRole ?? null
  if (flowRole === 'admin_rh' || flowRole === 'master' || flowRole === 'admin_financeiro') {
    return 'backoffice'
  }
  if (session.modules.includes('folha') || session.modules.includes('curriculos')) {
    return 'backoffice'
  }

  if (role === 'staff' && session.modules.includes('dashboard')) {
    return 'unit_manager'
  }

  return 'unit_locked'
}

export function canSelectUnitScope(session: AuthSession): boolean {
  return unitAccessTier(session) === 'backoffice'
}

export function canReadConsolidated(session: AuthSession): boolean {
  return canSelectUnitScope(session)
}
