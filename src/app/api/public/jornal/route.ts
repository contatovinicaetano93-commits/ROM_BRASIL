import { NextRequest, NextResponse } from 'next/server'
import { listPublicJornalArticles, toPublicJornalArticle } from '@/lib/jornal'
import { isJornalEditoria } from '@/lib/jornal/editorias'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'public, max-age=60, stale-while-revalidate=120',
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS })
}

/** Feed somente leitura das matérias públicas — o site romconcept.com.br consome depois. */
export async function GET(req: NextRequest) {
  const url = new URL(req.url)
  const editoriaRaw = url.searchParams.get('editoria')
  const editoria = editoriaRaw && isJornalEditoria(editoriaRaw) ? editoriaRaw : undefined
  try {
    const articles = await listPublicJornalArticles(editoria)
    return NextResponse.json(
      { data: { articles: articles.map(toPublicJornalArticle) }, meta: { visibility: 'publico' } },
      { headers: CORS },
    )
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Falha ao ler o feed público' },
      { status: 500, headers: CORS },
    )
  }
}
