/** Remove a inscrição deste aparelho no logout — evita aviso da conta anterior. */
export async function unsubscribeCurrentPush(): Promise<void> {
  if (typeof window === 'undefined') return
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return
  const registration = await navigator.serviceWorker.getRegistration('/')
  const sub = registration ? await registration.pushManager.getSubscription() : null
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
