import { NextRequest } from 'next/server'
import { ok, err, handleError } from '@/lib/api-response'
import { requireSession } from '@/lib/auth'
import { getSql } from '@/lib/db'
import type { RomPanelId } from '@/lib/brand'
import { canReadConsolidated } from '@/lib/unit-access'
import { runForUnit, withUnitScope } from '@/lib/unit-context'
import { isUnifiedUnitsEnabled } from '@/lib/unit-mode'

type UnitCount = {
  unit: RomPanelId
  contacts: number | null
  error: string | null
}

async function countContacts(): Promise<number | null> {
  const sql = getSql()
  const rows = (await sql`
    select count(*)::int as n
    from contacts
    where anonymized_at is null
  `) as Array<{ n: number | null }>
  const n = rows[0]?.n
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}

async function readUnit(unit: RomPanelId): Promise<UnitCount> {
  try {
    const contacts = await runForUnit(unit, () => countContacts())
    return { unit, contacts, error: null }
  } catch (error) {
    return {
      unit,
      contacts: null,
      error: error instanceof Error ? error.message : 'falha ao ler unidade',
    }
  }
}

/** Prova de leitura consolidada: contagem de contatos por unidade. Ausente = null, nunca 0 inventado. */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireSession(req)
    if (!auth.ok) return err(auth.message, auth.status)
    if (!isUnifiedUnitsEnabled()) return err('Modo unificado desligado', 404)
    if (!canReadConsolidated(auth.session)) {
      return err('Visão consolidada restrita ao backoffice', 403)
    }

    return await withUnitScope(
      req,
      auth.session,
      async (ctx) => {
        if (ctx.selection !== 'all') {
          const one = await readUnit(ctx.dataUnit)
          return ok({
            selection: ctx.selection,
            units: [one],
            total_contacts: one.contacts,
          })
        }

        const units = await Promise.all([readUnit('brasil'), readUnit('iguatemi')])
        const values = units.map((row) => row.contacts)
        const total =
          values.every((n) => n != null) ? values.reduce((sum, n) => sum + (n ?? 0), 0) : null
        return ok({
          selection: 'all',
          units,
          total_contacts: total,
        })
      },
      { allowAll: true },
    )
  } catch (e) {
    return handleError(e)
  }
}
