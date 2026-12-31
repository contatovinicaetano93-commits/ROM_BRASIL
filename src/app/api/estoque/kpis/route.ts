import { NextRequest } from 'next/server'
import { okCached, err, handleError } from '@/lib/api-response'
import { requireStock } from '@/lib/auth'
import { ttlGetOrSet } from '@/lib/ttl-cache'
import { computeStockKpis } from '@/lib/stock'
import { withUnitScope } from '@/lib/unit-context'

export async function GET(req: NextRequest) {
  try {
    const auth = await requireStock(req)
    if (!auth.ok) return err(auth.message, auth.status)

    return await withUnitScope(req, auth.session, async () => {
      const kpis = await ttlGetOrSet('estoque:kpis:v1', 45_000, () => computeStockKpis())
      return okCached(kpis, 30)
    })
  } catch (e) {
    return handleError(e)
  }
}
