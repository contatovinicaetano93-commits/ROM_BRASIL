async function currentPushSubscription(): Promise<PushSubscription | null> {
  if (typeof window === 'undefined') return null
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null
  const registration = await navigator.serviceWorker.getRegistration('/')
  return registration ? registration.pushManager.getSubscription() : null
}

/** Remove a inscrição deste aparelho no logout — evita aviso da conta anterior. */
export async function unsubscribeCurrentPush(): Promise<void> {
  const sub = await currentPushSubscription()
  if (!sub) return
  try {
    await fetch('/api/push/subscribe', {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    })
  } catch {
    // logout segue mesmo se a rede falhar
  }
  try {
    await sub.unsubscribe()
  } catch {
    // aparelho já sem inscrição
  }
}

/** Religa a inscrição local ao usuário atual — cobre troca de conta no mesmo aparelho. */
export async function rebindCurrentPush(): Promise<void> {
  const sub = await currentPushSubscription()
  if (!sub) return
  try {
    const save = await fetch('/api/push/subscribe', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sub.toJSON()),
    })
    if (!save.ok) await sub.unsubscribe()
  } catch {
    // sessão segue; Ajuda mostra o estado real na próxima leitura
  }
}
