import { NextRequest } from 'next/server'
import { ok, err, handleError } from '@/lib/api-response'
import { requireAdmin } from '@/lib/auth'
import { loadAvecProLinkDiagnostic } from '@/lib/intranet/avec-pro-link-diagnostic-load'

/**
 * GET — diagnóstico só-leitura dos vínculos intranet ↔ Avec.
 * Lista perfis sem vínculo, id ausente, nome/id cruzados, homônimos e
 * apelidos Avec ambíguos. Não altera cadastro nem carteira.
 */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin(req)
    if (!auth.ok) return err(auth.message, auth.status)
    const diagnostic = await loadAvecProLinkDiagnostic()
    return ok(diagnostic)
  } catch (e) {
    return handleError(e)
  }
}
