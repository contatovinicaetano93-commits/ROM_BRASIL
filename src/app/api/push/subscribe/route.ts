import { NextRequest } from 'next/server'
import { err, ok } from '@/lib/api-response'
import { requireSession } from '@/lib/auth'
import { isPushConfigured } from '@/lib/push/keys'
import {
  PushStoreUnavailableError,
  deletePushSubscription,
  hasPushSubscription,
  upsertPushSubscription,
} from '@/lib/push/store'
import { isAllowedPushEndpoint, parsePushSubscription, pushUserKey } from '@/lib/push/subscription'

export async function GET(req: NextRequest) {
  const auth = await requireSession(req)
  if (!auth.ok) return err(auth.message, auth.status)

  const endpoint = req.nextUrl.searchParams.get('endpoint')?.trim() ?? ''
  if (!isAllowedPushEndpoint(endpoint)) return err('Endpoint inválido', 400)

  try {
    const subscribed = await hasPushSubscription(endpoint, pushUserKey(auth.session))
    return ok({ subscribed })
  } catch (error) {
    if (error instanceof PushStoreUnavailableError) return err(error.message, 503)
    return err(error instanceof Error ? error.message : 'Falha ao ler a assinatura', 500)
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireSession(req)
  if (!auth.ok) return err(auth.message, auth.status)
  if (!isPushConfigured()) return err('Avisos push ainda não estão configurados neste ambiente.', 503)

  const body = await req.json().catch(() => null)
  const sub = parsePushSubscription(body)
  if (!sub) return err('Assinatura de push inválida', 400)

  try {
    await upsertPushSubscription(pushUserKey(auth.session), sub, req.headers.get('user-agent'))
    return ok({ subscribed: true })
  } catch (error) {
    if (error instanceof PushStoreUnavailableError) return err(error.message, 503)
    return err(error instanceof Error ? error.message : 'Falha ao guardar a assinatura', 500)
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireSession(req)
  if (!auth.ok) return err(auth.message, auth.status)

  const body = await req.json().catch(() => null)
  const endpoint = body && typeof body === 'object' && typeof body.endpoint === 'string' ? body.endpoint.trim() : ''
  if (!isAllowedPushEndpoint(endpoint)) return err('Endpoint inválido', 400)

  try {
    await deletePushSubscription(endpoint, pushUserKey(auth.session))
    return ok({ subscribed: false })
  } catch (error) {
    if (error instanceof PushStoreUnavailableError) return err(error.message, 503)
    return err(error instanceof Error ? error.message : 'Falha ao remover a assinatura', 500)
  }
}
