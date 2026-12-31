import { NextResponse } from 'next/server'
import { getJornalArticle, toPublicJornalArticle } from '@/lib/jornal'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'public, max-age=60, stale-while-revalidate=120',
}

type Ctx = { params: Promise<{ id: string }> }

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS })
}

export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params
  try {
    const article = await getJornalArticle(id, { publicOnly: true })
    if (!article) {
      return NextResponse.json({ error: 'Matéria não encontrada' }, { status: 404, headers: CORS })
    }
    return NextResponse.json({ data: { article: toPublicJornalArticle(article) } }, { headers: CORS })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Falha ao ler a matéria' },
      { status: 500, headers: CORS },
    )
  }
}
