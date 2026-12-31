import { NextRequest } from 'next/server'
import { ok, err, handleError } from '@/lib/api-response'
import { requireSession } from '@/lib/auth'
import { useSecureCookies } from '@/lib/env'
import { canSelectUnitScope } from '@/lib/unit-access'
import {
  UNIT_SCOPE_COOKIE,
  homeUnitFromSession,
  parseUnitScopeSelection,
  resolveUnitContext,
  unitContextPublicPayload,
} from '@/lib/unit-context'
import { isUnifiedUnitsEnabled } from '@/lib/unit-mode'

export async function GET(req: NextRequest) {
  try {
    const auth = await requireSession(req)
    if (!auth.ok) return err(auth.message, auth.status)
    const ctx = resolveUnitContext(req, auth.session)
    return ok(unitContextPublicPayload(ctx))
  } catch (e) {
    return handleError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireSession(req)
    if (!auth.ok) return err(auth.message, auth.status)
    if (!isUnifiedUnitsEnabled()) {
      return err('Modo unificado desligado', 404)
    }

    const body = (await req.json().catch(() => null)) as { unit?: unknown } | null
    const requested = parseUnitScopeSelection(typeof body?.unit === 'string' ? body.unit : null)
    if (!requested) return err('Unidade inválida', 422)

    const home = homeUnitFromSession(auth.session)
    if (!canSelectUnitScope(auth.session) && requested !== home) {
      return err('Unidade não permitida para este acesso', 403)
    }

    const probeUrl = new URL(req.url)
    probeUrl.searchParams.set('unit', requested)
    const probe = new NextRequest(probeUrl, {
      headers: { cookie: req.headers.get('cookie') ?? '' },
    })
    const ctx = resolveUnitContext(probe, auth.session)
    const res = ok(unitContextPublicPayload(ctx))
    res.cookies.set(UNIT_SCOPE_COOKIE, requested, {
      httpOnly: true,
      sameSite: 'lax',
      secure: useSecureCookies(),
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    })
    return res
  } catch (e) {
    return handleError(e)
  }
}
