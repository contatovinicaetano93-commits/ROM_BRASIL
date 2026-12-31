/**
 * Flag do modo unificado (uma app, unidade vinda da sessão).
 * Default OFF: deploys atuais de uma unidade seguem iguais.
 */
export function isUnifiedUnitsEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  const raw = env.ROM_UNIFIED_UNITS?.trim().toLowerCase()
  return raw === '1' || raw === 'true' || raw === 'yes'
}
