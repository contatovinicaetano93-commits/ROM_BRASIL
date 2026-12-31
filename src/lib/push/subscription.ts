export type PushSubscriptionInput = {
  endpoint: string
  keys: {
    p256dh: string
    auth: string
  }
}

const ENDPOINT_MAX = 2048
const KEY_MAX = 512

export function parsePushSubscription(body: unknown): PushSubscriptionInput | null {
  if (!body || typeof body !== 'object') return null
  const raw = body as Record<string, unknown>
  const endpoint = typeof raw.endpoint === 'string' ? raw.endpoint.trim() : ''
  const keys = raw.keys && typeof raw.keys === 'object' ? (raw.keys as Record<string, unknown>) : null
  const p256dh = typeof keys?.p256dh === 'string' ? keys.p256dh.trim() : ''
  const auth = typeof keys?.auth === 'string' ? keys.auth.trim() : ''
  if (!endpoint.startsWith('https://') || endpoint.length > ENDPOINT_MAX) return null
  if (!p256dh || !auth || p256dh.length > KEY_MAX || auth.length > KEY_MAX) return null
  return { endpoint, keys: { p256dh, auth } }
}

export function pushUserKey(session: { user: string; employeeId?: string | null }): string {
  if (session.employeeId) return `employee:${session.employeeId}`
  return `user:${session.user.trim().toLowerCase()}`
}
