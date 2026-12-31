import 'server-only'

import { sendNotification, setVapidDetails } from 'web-push'
import { readVapidConfig } from '@/lib/push/keys'
import { deletePushSubscription, listPushSubscriptionsForUser } from '@/lib/push/store'
import { isAllowedPushEndpoint } from '@/lib/push/subscription'

export type PushPayload = {
  title: string
  body: string
  href?: string
}

export type SendPushResult = {
  attempted: number
  sent: number
  removed: number
  failed: number
  skipped: boolean
}

function configureWebPush(): boolean {
  const vapid = readVapidConfig()
  if (!vapid) return false
  setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey)
  return true
}

function isGone(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const status = 'statusCode' in error ? Number((error as { statusCode?: number }).statusCode) : 0
  return status === 404 || status === 410
}

/** Envia um aviso para todos os aparelhos inscritos daquele usuário. */
export async function sendPushToUser(userKey: string, payload: PushPayload): Promise<SendPushResult> {
  if (!configureWebPush()) {
    return { attempted: 0, sent: 0, removed: 0, failed: 0, skipped: true }
  }

  const subscriptions = await listPushSubscriptionsForUser(userKey)
  const body = JSON.stringify({
    title: payload.title,
    body: payload.body,
    href:
      payload.href && payload.href.startsWith('/') && !payload.href.startsWith('//') ? payload.href : '/',
  })

  let sent = 0
  let removed = 0
  let failed = 0
  for (const sub of subscriptions) {
    if (!isAllowedPushEndpoint(sub.endpoint)) {
      await deletePushSubscription(sub.endpoint)
      removed += 1
      continue
    }
    try {
      await sendNotification(
        {
          endpoint: sub.endpoint,
          keys: sub.keys,
        },
        body,
      )
      sent += 1
    } catch (error) {
      if (isGone(error)) {
        await deletePushSubscription(sub.endpoint)
        removed += 1
        continue
      }
      failed += 1
    }
  }

  return { attempted: subscriptions.length, sent, removed, failed, skipped: false }
}
