import { NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { Logger } from '@/lib/logger'
import { isProduction } from '@/lib/env'
import { isDbPoolExhaustedError } from '@/lib/db'
import { isDbStatementTimeoutError } from '@/lib/db-statement-timeout'
import { isDbQuotaError, dbQuotaUserMessage } from '@/lib/avec/db-quota-errors'
import { UnitAccessError } from '@/lib/unit-context'

const logger = new Logger('API')

export function ok<T>(
  data: T,
  meta?: Record<string, unknown>,
  status = 200,
  headers?: HeadersInit,
) {
  return NextResponse.json(
    { data, meta: meta ?? null },
    {
      status,
      headers: {
        ...(headers ?? {}),
      },
    },
  )
}

/** Resposta JSON com cache privado curto (browser / edge do usuário). */
export function okCached<T>(
  data: T,
  maxAgeSec: number,
  meta?: Record<string, unknown>,
  status = 200,
) {
  const age = Math.max(0, Math.min(300, Math.floor(maxAgeSec)))
  return ok(data, meta, status, {
    'Cache-Control': `private, max-age=${age}, stale-while-revalidate=${age * 2}`,
    // Unidade e sessão viajam em cookie; sem Vary o browser reusa a outra unidade.
    Vary: 'Cookie',
  })
}

export function err(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status })
}

export function handleError(e: unknown) {
  if (e instanceof ZodError) {
    return err(e.issues.map((i) => i.message).join(', '), 422)
  }
  if (e instanceof UnitAccessError) {
    return err(e.message, e.status)
  }
  if (isDbQuotaError(e)) {
    logger.error('DB quota blocked request', {
      message: e instanceof Error ? e.message : String(e),
    })
    return err(dbQuotaUserMessage(e), 503)
  }
  if (isDbPoolExhaustedError(e)) {
    return err(
      isProduction()
        ? 'Banco temporariamente ocupado — atualize a página em alguns segundos'
        : e instanceof Error
          ? e.message
          : String(e),
      503,
    )
  }
  if (isDbStatementTimeoutError(e)) {
    logger.error('DB statement timeout in API route', {
      message: e instanceof Error ? e.message : String(e),
    })
    return err(
      isProduction()
        ? 'Consulta demorou demais — tente de novo ou refine a busca'
        : e instanceof Error
          ? e.message
          : String(e),
      504,
    )
  }
  if (e instanceof Error) {
    // Log full error server-side, return generic message to client
    logger.error('Unhandled error in API route', {
      message: e.message,
      stack: e.stack,
      name: e.name,
    })
    const clientMessage = isProduction() ? 'Erro interno do servidor' : e.message
    return err(clientMessage, 500)
  }
  logger.error('Unknown error in API route', { error: String(e) })
  return err('Erro desconhecido', 500)
}
