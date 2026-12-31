import { parseRomPanelId, type RomPanelId } from '@/lib/brand'

type EnvMap = Record<string, string | undefined>

const UNIT_SALON_ENV: Record<RomPanelId, readonly string[]> = {
  brasil: ['UNIT_BRASIL_DATABASE_URL', 'BRASIL_DATABASE_URL', 'NEON_BRASIL_DATABASE_URL'],
  iguatemi: ['UNIT_IGUATEMI_DATABASE_URL', 'IGUATEMI_DATABASE_URL', 'NEON_IGUATEMI_DATABASE_URL'],
}

const UNIT_INTRANET_ENV: Record<RomPanelId, readonly string[]> = {
  brasil: ['UNIT_BRASIL_INTRANET_DATABASE_URL', 'INTRANET_BRASIL_DATABASE_URL'],
  iguatemi: ['UNIT_IGUATEMI_INTRANET_DATABASE_URL', 'INTRANET_IGUATEMI_DATABASE_URL'],
}

function firstEnv(names: readonly string[], env: EnvMap): string | null {
  for (const name of names) {
    const raw = env[name]?.trim()
    if (raw) return raw
  }
  return null
}

export function deploymentPanelId(env: EnvMap = process.env): RomPanelId {
  return parseRomPanelId(env.ROM_PANEL ?? env.NEXT_PUBLIC_ROM_PANEL)
}

/** URL do salão da unidade. No deploy local, cai no DATABASE_URL da instância. */
export function salonDatabaseUrlForUnit(
  unit: RomPanelId,
  env: EnvMap = process.env,
): string | null {
  const fromAlias = firstEnv(UNIT_SALON_ENV[unit], env)
  if (fromAlias) return fromAlias
  if (unit === deploymentPanelId(env)) {
    return env.DATABASE_URL?.trim() || null
  }
  return null
}

/** URL da intranet (colaboradores/CMS). Sem alias, reusa o banco do salão da unidade. */
export function intranetDatabaseUrlForUnit(
  unit: RomPanelId,
  env: EnvMap = process.env,
): string | null {
  const fromAlias = firstEnv(UNIT_INTRANET_ENV[unit], env)
  if (fromAlias) return fromAlias
  if (unit === deploymentPanelId(env)) {
    const localIntranet = env.INTRANET_DATABASE_URL?.trim()
    if (localIntranet) return localIntranet
  }
  // Sem URL própria de intranet: o Neon da unidade costuma ser o mesmo do salão.
  return salonDatabaseUrlForUnit(unit, env)
}

export function unitDatabaseConfigured(unit: RomPanelId, env: EnvMap = process.env): boolean {
  return Boolean(salonDatabaseUrlForUnit(unit, env))
}
