/**
 * Diagnóstico só-leitura dos vínculos profissional intranet ↔ Avec.
 *
 *   ROM_PANEL=brasil DATABASE_URL=... INTRANET_DATABASE_URL=... \
 *     npx tsx --require ./scripts/mock-server-only.cjs scripts/diagnose-avec-pro-links.ts
 *
 * Não grava, não atualiza e não apaga nada.
 */
import { loadAvecProLinkDiagnostic } from '../src/lib/intranet/avec-pro-link-diagnostic-load'

async function main() {
  const report = await loadAvecProLinkDiagnostic()
  console.log(
    JSON.stringify(
      {
        read_only: true,
        employees_checked: report.employees_checked,
        roster_size: report.roster_size,
        issue_count: report.issues.length,
        ambiguous_avec_name_count: report.ambiguous_avec_names.length,
        issues: report.issues,
        ambiguous_avec_names: report.ambiguous_avec_names,
      },
      null,
      2,
    ),
  )
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
