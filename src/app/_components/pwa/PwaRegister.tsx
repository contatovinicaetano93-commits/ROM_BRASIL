'use client'

import { useEffect } from 'react'
import { PWA_SW_PATH } from '@/lib/pwa/constants'

export function PwaRegister() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const allowDev = process.env.NEXT_PUBLIC_PWA_DEV === '1'
    if (process.env.NODE_ENV !== 'production' && !allowDev) return

    void navigator.serviceWorker.register(PWA_SW_PATH, {
      scope: '/',
      updateViaCache: 'none',
    })
  }, [])

  return null
}
