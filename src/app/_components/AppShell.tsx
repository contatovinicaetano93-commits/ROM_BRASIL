'use client'

import { usePathname } from 'next/navigation'
import { SessionProvider } from './SessionProvider'
import { IntranetShell } from './intranet/IntranetShell'
import { InstallPrompt } from './pwa/InstallPrompt'
import { PwaRegister } from './pwa/PwaRegister'

const STANDALONE_PATHS = ['/login', '/offline']

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  const body = STANDALONE_PATHS.includes(pathname) ? (
    <>{children}</>
  ) : (
    <SessionProvider>
      <IntranetShell>{children}</IntranetShell>
    </SessionProvider>
  )

  return (
    <>
      <PwaRegister />
      {body}
      <InstallPrompt />
    </>
  )
}
