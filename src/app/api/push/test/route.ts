import { NextRequest } from 'next/server'
import { err, ok } from '@/lib/api-response'
import { requireSession } from '@/lib/auth'
import { isPushConfigured } from '@/lib/push/keys'
import { sendPushToUser } from '@/lib/push/send'
import { PushStoreUnavailableError } from '@/lib/push/store'
import { pushUserKey } from '@/lib/push/subscription'

/** Dispara um aviso só para o usuário logado — útil para validar o aparelho. */
export async function POST(req: NextRequest) {
  const auth = await requireSession(req)
  if (!auth.ok) return err(auth.message, auth.status)
  if (!isPushConfigured()) return err('Avisos push ainda não estão configurados neste ambiente.', 503)

  try {
    const result = await sendPushToUser(pushUserKey(auth.session), {
      title: 'ROM',
      body: 'Aviso de teste da intranet. Se você está lendo isto, o push chegou neste aparelho.',
      href: '/ajuda',
    })
    return ok(result)
  } catch (error) {
    if (error instanceof PushStoreUnavailableError) return err(error.message, 503)
    return err(error instanceof Error ? error.message : 'Falha ao enviar o aviso', 500)
  }
}
