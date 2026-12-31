import { NextRequest } from 'next/server'
import { err, ok } from '@/lib/api-response'
import { requireSession } from '@/lib/auth'
import { isPushConfigured, publicVapidKey } from '@/lib/push/keys'

export async function GET(req: NextRequest) {
  const auth = await requireSession(req)
  if (!auth.ok) return err(auth.message, auth.status)
  const publicKey = publicVapidKey()
  return ok({
    enabled: isPushConfigured() && Boolean(publicKey),
    publicKey: isPushConfigured() ? publicKey : null,
  })
}
