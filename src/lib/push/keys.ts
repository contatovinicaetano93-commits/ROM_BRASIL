import 'server-only'

export type VapidConfig = {
  publicKey: string
  privateKey: string
  subject: string
}

export function readVapidConfig(): VapidConfig | null {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || process.env.VAPID_PUBLIC_KEY?.trim()
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim()
  if (!publicKey || !privateKey) return null
  const subject = process.env.VAPID_SUBJECT?.trim() || 'mailto:intranet@romconcept.com.br'
  return { publicKey, privateKey, subject }
}

export function isPushConfigured(): boolean {
  return readVapidConfig() != null
}

export function publicVapidKey(): string | null {
  return readVapidConfig()?.publicKey ?? process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? null
}
