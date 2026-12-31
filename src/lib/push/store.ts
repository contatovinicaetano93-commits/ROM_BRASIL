import 'server-only'

import { getIntranetSql } from '@/lib/db'
import { ensureIntranetSchema } from '@/lib/intranet/ensure-schema'
import type { PushSubscriptionInput } from '@/lib/push/subscription'

export type StoredPushSubscription = PushSubscriptionInput & {
  userKey: string
}

function isMissingRelation(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error)
  return /push_subscriptions|does not exist|relation|DATABASE_URL não configurada/i.test(msg)
}

export class PushStoreUnavailableError extends Error {
  constructor(message = 'Assinaturas de push ainda não estão no banco. Rode as migrations.') {
    super(message)
    this.name = 'PushStoreUnavailableError'
  }
}

export async function upsertPushSubscription(
  userKey: string,
  sub: PushSubscriptionInput,
  userAgent?: string | null,
): Promise<void> {
  await ensureIntranetSchema().catch(() => {})
  const sql = getIntranetSql()
  try {
    await sql`
      insert into push_subscriptions (user_key, endpoint, p256dh, auth, user_agent, updated_at)
      values (${userKey}, ${sub.endpoint}, ${sub.keys.p256dh}, ${sub.keys.auth}, ${userAgent ?? null}, now())
      on conflict (endpoint) do update set
        user_key = excluded.user_key,
        p256dh = excluded.p256dh,
        auth = excluded.auth,
        user_agent = excluded.user_agent,
        updated_at = now()
    `
  } catch (error) {
    if (isMissingRelation(error)) throw new PushStoreUnavailableError()
    throw error
  }
}

export async function deletePushSubscription(endpoint: string, userKey?: string): Promise<void> {
  await ensureIntranetSchema().catch(() => {})
  const sql = getIntranetSql()
  try {
    if (userKey) {
      await sql`delete from push_subscriptions where endpoint = ${endpoint} and user_key = ${userKey}`
      return
    }
    await sql`delete from push_subscriptions where endpoint = ${endpoint}`
  } catch (error) {
    if (isMissingRelation(error)) throw new PushStoreUnavailableError()
    throw error
  }
}

export async function deletePushSubscriptionsForUser(userKey: string): Promise<void> {
  await ensureIntranetSchema().catch(() => {})
  const sql = getIntranetSql()
  try {
    await sql`delete from push_subscriptions where user_key = ${userKey}`
  } catch (error) {
    if (isMissingRelation(error)) throw new PushStoreUnavailableError()
    throw error
  }
}

export async function hasPushSubscription(endpoint: string, userKey: string): Promise<boolean> {
  await ensureIntranetSchema().catch(() => {})
  const sql = getIntranetSql()
  try {
    const rows = (await sql`
      select 1 as ok
      from push_subscriptions
      where endpoint = ${endpoint} and user_key = ${userKey}
      limit 1
    `) as { ok: number }[]
    return (rows ?? []).length > 0
  } catch (error) {
    if (isMissingRelation(error)) throw new PushStoreUnavailableError()
    throw error
  }
}

export async function listPushSubscriptionsForUser(userKey: string): Promise<StoredPushSubscription[]> {
  await ensureIntranetSchema().catch(() => {})
  const sql = getIntranetSql()
  try {
    const rows = (await sql`
      select user_key, endpoint, p256dh, auth
      from push_subscriptions
      where user_key = ${userKey}
    `) as { user_key: string; endpoint: string; p256dh: string; auth: string }[]
    return (rows ?? []).map((row) => ({
      userKey: row.user_key,
      endpoint: row.endpoint,
      keys: { p256dh: row.p256dh, auth: row.auth },
    }))
  } catch (error) {
    if (isMissingRelation(error)) throw new PushStoreUnavailableError()
    throw error
  }
}
