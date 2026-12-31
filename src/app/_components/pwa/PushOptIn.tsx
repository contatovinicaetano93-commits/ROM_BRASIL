'use client'

import { useCallback, useEffect, useState } from 'react'
import { isIosUserAgent, isStandaloneDisplay } from '@/lib/pwa/install'

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export function PushOptIn() {
  const [supported, setSupported] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const [subscribed, setSubscribed] = useState(false)
  const [iosNeedsInstall, setIosNeedsInstall] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    await Promise.resolve()
    const hasPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
    setSupported(hasPush)
    if (!hasPush) return

    const nav = window.navigator as Navigator & { standalone?: boolean }
    const standalone = isStandaloneDisplay({
      displayModeStandalone: window.matchMedia('(display-mode: standalone)').matches,
      navigatorStandalone: nav.standalone,
    })
    setIosNeedsInstall(isIosUserAgent(nav.userAgent, nav.platform, nav.maxTouchPoints) && !standalone)

    const vapidRes = await fetch('/api/push/vapid', { credentials: 'include', cache: 'no-store' })
    const vapidJson = await vapidRes.json().catch(() => null)
    setEnabled(Boolean(vapidRes.ok && vapidJson?.data?.enabled && vapidJson?.data?.publicKey))

    const registration = await navigator.serviceWorker.getRegistration('/')
    const current = registration ? await registration.pushManager.getSubscription() : null
    if (!current) {
      setSubscribed(false)
      return
    }
    const status = await fetch(`/api/push/subscribe?endpoint=${encodeURIComponent(current.endpoint)}`, {
      credentials: 'include',
      cache: 'no-store',
    })
    const statusJson = await status.json().catch(() => null)
    setSubscribed(Boolean(status.ok && statusJson?.data?.subscribed))
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        await refresh()
      } catch {
        if (!cancelled) setMessage('Não foi possível ler o estado dos avisos neste aparelho.')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [refresh])

  async function subscribe() {
    setBusy(true)
    setMessage(null)
    let created: PushSubscription | null = null
    try {
      const vapidRes = await fetch('/api/push/vapid', { credentials: 'include', cache: 'no-store' })
      const vapidJson = await vapidRes.json().catch(() => null)
      const publicKey = vapidJson?.data?.publicKey as string | undefined
      if (!vapidRes.ok || !publicKey) {
        setMessage(vapidJson?.error ?? 'Avisos push ainda não estão configurados neste ambiente.')
        return
      }
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        setMessage('Permissão de notificação negada. Você pode liberar depois nas configurações do aparelho.')
        return
      }
      const registration = await navigator.serviceWorker.ready
      created = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      })
      const save = await fetch('/api/push/subscribe', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(created.toJSON()),
      })
      const saveJson = await save.json().catch(() => null)
      if (!save.ok) {
        await created.unsubscribe().catch(() => {})
        created = null
        setSubscribed(false)
        setMessage(saveJson?.error ?? 'Não foi possível guardar a assinatura.')
        return
      }
      setSubscribed(true)
      setMessage('Avisos ativados neste aparelho.')
    } catch (error) {
      if (created) await created.unsubscribe().catch(() => {})
      setSubscribed(false)
      setMessage(error instanceof Error ? error.message : 'Falha ao ativar os avisos.')
    } finally {
      setBusy(false)
    }
  }

  async function unsubscribe() {
    setBusy(true)
    setMessage(null)
    try {
      const registration = await navigator.serviceWorker.getRegistration('/')
      const sub = registration ? await registration.pushManager.getSubscription() : null
      if (sub) {
        await fetch('/api/push/subscribe', {
          method: 'DELETE',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        })
        await sub.unsubscribe()
      }
      setSubscribed(false)
      setMessage('Avisos desativados neste aparelho.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Falha ao desativar os avisos.')
    } finally {
      setBusy(false)
    }
  }

  async function sendTest() {
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch('/api/push/test', { method: 'POST', credentials: 'include' })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        setMessage(json?.error ?? 'Não foi possível enviar o aviso de teste.')
        return
      }
      const sent = json?.data?.sent ?? 0
      setMessage(sent > 0 ? 'Aviso de teste enviado.' : 'Nenhum aparelho inscrito recebeu o teste.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Falha ao enviar o teste.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card px-5 py-4">
      <h2 className="text-sm font-semibold">Avisos no aparelho</h2>
      <p className="mt-1 text-sm text-muted">
        Push da intranet. No iPhone, só funciona depois de instalar o ROM na Tela de Início (iOS 16.4 ou
        superior).
      </p>
      {!supported && <p className="mt-3 text-sm text-muted">Este navegador não suporta avisos push.</p>}
      {supported && iosNeedsInstall && (
        <p className="mt-3 text-sm text-muted">
          Instale o app primeiro: Compartilhar → Adicionar à Tela de Início. Depois abra pelo ícone e volte
          aqui.
        </p>
      )}
      {supported && !enabled && (
        <p className="mt-3 text-sm text-muted">
          O servidor ainda não tem as chaves VAPID. A inscrição fica disponível depois que elas forem
          configuradas.
        </p>
      )}
      {supported && enabled && !iosNeedsInstall && (
        <div className="mt-3 flex flex-wrap gap-2">
          {subscribed ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void sendTest()}
                className="rounded-xl bg-foreground px-3 py-2 text-sm font-medium text-background disabled:opacity-60"
              >
                Enviar teste
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void unsubscribe()}
                className="rounded-xl border border-border bg-surface px-3 py-2 text-sm disabled:opacity-60"
              >
                Desativar avisos
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void subscribe()}
              className="rounded-xl bg-foreground px-3 py-2 text-sm font-medium text-background disabled:opacity-60"
            >
              Ativar avisos neste aparelho
            </button>
          )}
        </div>
      )}
      {message && <p className="mt-3 text-sm text-muted">{message}</p>}
    </section>
  )
}
