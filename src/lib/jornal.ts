import 'server-only'

import { getIntranetSql } from '@/lib/db'
import { ensureIntranetSchema } from '@/lib/intranet/ensure-schema'
import {
  parseJornalEditoria,
  parseJornalVisibility,
  type JornalEditoria,
  type JornalVisibility,
} from '@/lib/jornal/editorias'

export type JornalArticle = {
  id: string
  title: string
  body: string
  excerpt: string
  cover_url: string | null
  editoria: JornalEditoria
  visibility: JornalVisibility
  author_name: string
  published_at: string | null
}

function isMissingRelation(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error)
  return /intranet_posts|editoria|visibility|does not exist|relation|DATABASE_URL não configurada/i.test(msg)
}

function isoOrNull(value: unknown): string | null {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString()
  const parsed = new Date(String(value))
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString()
}

function mapArticle(row: Record<string, unknown>): JornalArticle {
  return {
    id: String(row.id),
    title: String(row.title),
    body: String(row.body ?? ''),
    excerpt: String(row.excerpt ?? ''),
    cover_url: row.image_url ? String(row.image_url) : null,
    editoria: parseJornalEditoria(row.editoria),
    visibility: parseJornalVisibility(row.visibility),
    author_name: String(row.author_name ?? ''),
    published_at: isoOrNull(row.published_at),
  }
}

async function ready(): Promise<void> {
  await ensureIntranetSchema().catch(() => {})
}

export async function listJornalArticles(opts?: {
  editoria?: JornalEditoria
  includeDrafts?: boolean
}): Promise<JornalArticle[]> {
  try {
    await ready()
    const sql = getIntranetSql()
    const editoria = opts?.editoria
    const rows = opts?.includeDrafts
      ? editoria
        ? ((await sql`
            select * from intranet_posts
            where kind = 'news' and (editoria = ${editoria} or (editoria is null and ${editoria} = 'comunicados'))
            order by coalesce(published_at, created_at) desc
            limit 80
          `) as Record<string, unknown>[])
        : ((await sql`
            select * from intranet_posts
            where kind = 'news'
            order by coalesce(published_at, created_at) desc
            limit 80
          `) as Record<string, unknown>[])
      : editoria
        ? ((await sql`
            select * from intranet_posts
            where kind = 'news'
              and published_at is not null
              and (editoria = ${editoria} or (editoria is null and ${editoria} = 'comunicados'))
            order by published_at desc
            limit 80
          `) as Record<string, unknown>[])
        : ((await sql`
            select * from intranet_posts
            where kind = 'news' and published_at is not null
            order by published_at desc
            limit 80
          `) as Record<string, unknown>[])
    return rows.map(mapArticle)
  } catch (error) {
    if (isMissingRelation(error)) return []
    throw error
  }
}

export async function listPublicJornalArticles(editoria?: JornalEditoria): Promise<JornalArticle[]> {
  try {
    // Leitura pública: sem ensureIntranetSchema — DDL fica só em rota autenticada/cron.
    const sql = getIntranetSql()
    const rows = editoria
      ? ((await sql`
          select * from intranet_posts
          where kind = 'news'
            and published_at is not null
            and visibility = 'publico'
            and (editoria = ${editoria} or (editoria is null and ${editoria} = 'comunicados'))
          order by published_at desc
          limit 50
        `) as Record<string, unknown>[])
      : ((await sql`
          select * from intranet_posts
          where kind = 'news'
            and published_at is not null
            and visibility = 'publico'
          order by published_at desc
          limit 50
        `) as Record<string, unknown>[])
    return rows.map(mapArticle)
  } catch (error) {
    if (isMissingRelation(error)) return []
    throw error
  }
}

export async function getJornalArticle(
  id: string,
  opts?: { publicOnly?: boolean; includeDrafts?: boolean },
): Promise<JornalArticle | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return null
  }
  try {
    if (!opts?.publicOnly) await ready()
    const sql = getIntranetSql()
    const rows = (await sql`
      select * from intranet_posts
      where id = ${id}::uuid and kind = 'news'
      limit 1
    `) as Record<string, unknown>[]
    const row = rows[0]
    if (!row) return null
    const article = mapArticle(row)
    if (!opts?.includeDrafts && !article.published_at) return null
    if (opts?.publicOnly && article.visibility !== 'publico') return null
    return article
  } catch (error) {
    if (isMissingRelation(error)) return null
    throw error
  }
}

export async function createJornalArticle(input: {
  title: string
  body?: string
  excerpt?: string
  cover_url?: string | null
  editoria: JornalEditoria
  visibility: JornalVisibility
  author_name: string
  author_id?: string | null
  publish?: boolean
}): Promise<JornalArticle> {
  await ready()
  const sql = getIntranetSql()
  const publishedAt = input.publish === false ? null : new Date().toISOString()
  const rows = (await sql`
    insert into intranet_posts (
      kind, title, body, excerpt, image_url, published_at, author_name, author_id, editoria, visibility
    ) values (
      'news',
      ${input.title.trim()},
      ${input.body?.trim() ?? ''},
      ${input.excerpt?.trim() ?? ''},
      ${input.cover_url ?? null},
      ${publishedAt},
      ${input.author_name},
      ${input.author_id ?? null},
      ${input.editoria},
      ${input.visibility}
    )
    returning *
  `) as Record<string, unknown>[]
  const created = rows[0]
  if (!created) throw new Error('Falha ao publicar a matéria.')
  return mapArticle(created)
}

export async function updateJornalArticle(
  id: string,
  input: {
    title?: string
    body?: string
    excerpt?: string
    cover_url?: string | null
    editoria?: JornalEditoria
    visibility?: JornalVisibility
    publish?: boolean
  },
): Promise<JornalArticle> {
  await ready()
  const current = await getJornalArticle(id, { includeDrafts: true })
  if (!current) throw new Error('Matéria não encontrada.')
  const sql = getIntranetSql()
  const title = input.title?.trim() || current.title
  const body = input.body !== undefined ? input.body.trim() : current.body
  const excerpt = input.excerpt !== undefined ? input.excerpt.trim() : current.excerpt
  const cover = input.cover_url !== undefined ? input.cover_url : current.cover_url
  const editoria = input.editoria ?? current.editoria
  const visibility = input.visibility ?? current.visibility
  const publishedAt = nextJornalPublishedAt(current.published_at, input.publish)
  const rows = (await sql`
    update intranet_posts
    set title = ${title},
        body = ${body},
        excerpt = ${excerpt},
        image_url = ${cover},
        editoria = ${editoria},
        visibility = ${visibility},
        published_at = ${publishedAt},
        updated_at = now()
    where id = ${id}::uuid and kind = 'news'
    returning *
  `) as Record<string, unknown>[]
  const updated = rows[0]
  if (!updated) throw new Error('Falha ao atualizar a matéria.')
  return mapArticle(updated)
}

/** PATCH sem `publish` preserva rascunho/publicado; só `true`/`false` altera. */
export function nextJornalPublishedAt(
  current: string | null,
  publish: boolean | undefined,
  nowIso = new Date().toISOString(),
): string | null {
  if (publish === true) return current ?? nowIso
  if (publish === false) return null
  return current
}

export function toPublicJornalArticle(article: JornalArticle) {
  return {
    id: article.id,
    title: article.title,
    excerpt: article.excerpt,
    body: article.body,
    cover_url: article.cover_url,
    editoria: article.editoria,
    author_name: article.author_name,
    published_at: article.published_at,
  }
}
