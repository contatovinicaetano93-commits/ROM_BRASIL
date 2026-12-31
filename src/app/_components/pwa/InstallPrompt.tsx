'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import { Share, X } from 'lucide-react'
import { PWA_INSTALL_DISMISS_KEY } from '@/lib/pwa/constants'
import {
  detectInstallPlatform,
  shouldShowInstallPrompt,
  type InstallPlatform,
} from '@/lib/pwa/install'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(PWA_INSTALL_DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

function writeDismissed() {
  try {
    window.localStorage.setItem(PWA_INSTALL_DISMISS_KEY, '1')
  } catch {
    // private mode
  }
}

function subscribeNoop() {
  return () => {}
}

function readPlatform(): InstallPlatform {
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return detectInstallPlatform({
    userAgent: nav.userAgent,
    platform: nav.platform,
    maxTouchPoints: nav.maxTouchPoints,
    displayModeStandalone: window.matchMedia('(display-mode: standalone)').matches,
    navigatorStandalone: nav.standalone,
  })
}

export function InstallPrompt() {
  const pathname = usePathname()
  const detected = useSyncExternalStore(subscribeNoop, readPlatform, () => 'unknown' as const)
  const storedDismissed = useSyncExternalStore(subscribeNoop, readDismissed, () => true)
  const [dismissedNow, setDismissedNow] = useState(false)
  const [installed, setInstalled] = useState(false)
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [installing, setInstalling] = useState(false)

  const platform: InstallPlatform = installed ? 'standalone' : detected
  const dismissed = storedDismissed || dismissedNow

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault()
      setDeferred(event as BeforeInstallPromptEvent)
    }
    const onInstalled = () => {
      setDeferred(null)
      setInstalled(true)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const visible = shouldShowInstallPrompt({
    platform,
    dismissed,
    canNativePrompt: deferred != null,
  })

  if (!visible) return null

  function dismiss() {
    writeDismissed()
    setDismissedNow(true)
  }

  async function install() {
    if (!deferred) return
    setInstalling(true)
    try {
      await deferred.prompt()
      const choice = await deferred.userChoice
      setDeferred(null)
      if (choice.outcome === 'accepted') setInstalled(true)
      else dismiss()
    } finally {
      setInstalling(false)
    }
  }

  const aboveBottomNav = pathname !== '/login' && pathname !== '/offline'

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 z-40 px-4 ${
        aboveBottomNav
          ? 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-6'
          : 'bottom-[calc(1.25rem+env(safe-area-inset-bottom))]'
      }`}
    >
      <div className="pointer-events-auto mx-auto flex max-w-lg items-start gap-3 rounded-2xl border border-border bg-card p-4 shadow-lg">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">Instalar o ROM</p>
          {platform === 'ios' ? (
            <p className="mt-1 text-sm text-muted">
              No iPhone: toque em <Share size={14} className="mb-0.5 inline" aria-hidden />{' '}
              <span className="font-medium text-foreground">Compartilhar</span> e depois em{' '}
              <span className="font-medium text-foreground">Adicionar à Tela de Início</span>.
            </p>
          ) : (
            <p className="mt-1 text-sm text-muted">
              Coloque o ícone na tela inicial para abrir a intranet como aplicativo, sem a barra do navegador.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {platform !== 'ios' && (
              <button
                type="button"
                onClick={() => void install()}
                disabled={installing}
                className="rounded-xl bg-foreground px-3 py-2 text-sm font-medium text-background disabled:opacity-60"
              >
                {installing ? 'Instalando…' : 'Instalar'}
              </button>
            )}
            <button
              type="button"
              onClick={dismiss}
              className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground"
            >
              Agora não
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dispensar instalação"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
