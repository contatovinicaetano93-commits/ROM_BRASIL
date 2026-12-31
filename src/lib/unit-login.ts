import 'server-only'

import type { RomPanelId } from '@/lib/brand'
import { getSqlForUrl } from '@/lib/db'
import {
  findEmployeeByEmail,
  findEmployeeByEmailWithSql,
  findEmployeeById,
  findEmployeeByIdWithSql,
  type EmployeeRecord,
} from '@/lib/employees'
import { intranetDatabaseUrlForUnit } from '@/lib/unit-db'
import { isUnifiedUnitsEnabled } from '@/lib/unit-mode'
import { deploymentPanelId } from '@/lib/unit-db'

export type EmployeeHome = {
  employee: EmployeeRecord
  homeUnit: RomPanelId
}

async function employeeByEmailInUnit(
  email: string,
  unit: RomPanelId,
): Promise<EmployeeRecord | null> {
  const local = deploymentPanelId()
  if (unit === local) return findEmployeeByEmail(email)
  const url = intranetDatabaseUrlForUnit(unit)
  if (!url) return null
  return findEmployeeByEmailWithSql(getSqlForUrl(url), email)
}

async function employeeByIdInUnit(
  id: string,
  unit: RomPanelId,
): Promise<EmployeeRecord | null> {
  const local = deploymentPanelId()
  if (unit === local) return findEmployeeById(id)
  const url = intranetDatabaseUrlForUnit(unit)
  if (!url) return null
  return findEmployeeByIdWithSql(getSqlForUrl(url), id)
}

/**
 * Login unificado: procura o e-mail nos dois bancos.
 * Se existir nas duas unidades, fica a do deploy atual (home) — conflito documentado no PR.
 */
export async function findEmployeeForLogin(email: string): Promise<EmployeeHome | null> {
  const local = deploymentPanelId()
  if (!isUnifiedUnitsEnabled()) {
    const employee = await findEmployeeByEmail(email)
    return employee ? { employee, homeUnit: local } : null
  }

  const localHit = await employeeByEmailInUnit(email, local)
  if (localHit) return { employee: localHit, homeUnit: local }

  const peer: RomPanelId = local === 'brasil' ? 'iguatemi' : 'brasil'
  const peerHit = await employeeByEmailInUnit(email, peer)
  if (peerHit) return { employee: peerHit, homeUnit: peer }
  return null
}

export async function findEmployeeForSession(
  employeeId: string,
  homeUnit: RomPanelId | null | undefined,
): Promise<EmployeeRecord | null> {
  const unit = homeUnit ?? deploymentPanelId()
  if (!isUnifiedUnitsEnabled()) return findEmployeeById(employeeId)
  return employeeByIdInUnit(employeeId, unit)
}
