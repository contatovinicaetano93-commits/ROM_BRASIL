import { ok } from '@/lib/api-response'
import { AUTH_COOKIE } from '@/lib/auth'
import { useSecureCookies } from '@/lib/env'
import { UNIT_SCOPE_COOKIE } from '@/lib/unit-context'

export async function POST() {
  const res = ok({ auth: 'logged_out' })
  res.cookies.set(AUTH_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: useSecureCookies(),
    path: '/',
    maxAge: 0,
  })
  res.cookies.set(UNIT_SCOPE_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: useSecureCookies(),
    path: '/',
    maxAge: 0,
  })
  return res
}
