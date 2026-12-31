import { NextRequest } from 'next/server'
import { err, ok } from '@/lib/api-response'
import { requirePublisher, requireSession } from '@/lib/auth'
import { AuditLogger } from '@/lib/audit'
import { getJornalArticle, updateJornalArticle } from '@/lib/jornal'
import { isJornalEditoria, isJornalVisibility } from '@/lib/jornal/editorias'
import { formatInstagramCaption, formatWhatsAppArticle } from '@/lib/jornal/format'

type Ctx = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, ctx: Ctx) {
  const auth = await requireSession(req)
  if (!auth.ok) return err(auth.message, auth.status)
  const { id } = await ctx.params
  try {
    const article = await getJornalArticle(id, { includeDrafts: auth.session.canPublish })
    if (!article) return err('Matéria não encontrada', 404)
    return ok({
      article,
      canPublish: auth.session.canPublish,
      whatsapp: formatWhatsAppArticle(article),
      instagram: formatInstagramCaption(article),
    })
  } catch (error) {
    return err(error instanceof Error ? error.message : 'Falha ao ler a matéria', 500)
  }
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const auth = await requirePublisher(req)
  if (!auth.ok) return err(auth.message, auth.status)
  const { id } = await ctx.params
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') return err('Dados inválidos', 400)
  if (body.editoria != null && !isJornalEditoria(body.editoria)) return err('Editoria inválida', 400)
  if (body.visibility != null && !isJornalVisibility(body.visibility)) {
    return err('Visibilidade inválida', 400)
  }
  try {
    const article = await updateJornalArticle(id, {
      title: typeof body.title === 'string' ? body.title : undefined,
      body: typeof body.body === 'string' ? body.body : undefined,
      excerpt: typeof body.excerpt === 'string' ? body.excerpt : undefined,
      cover_url:
        body.cover_url === null
          ? null
          : typeof body.cover_url === 'string'
            ? body.cover_url.trim() || null
            : undefined,
      editoria: isJornalEditoria(body.editoria) ? body.editoria : undefined,
      visibility: isJornalVisibility(body.visibility) ? body.visibility : undefined,
      publish: typeof body.publish === 'boolean' ? body.publish : undefined,
    })
    await AuditLogger.log(auth.session.user, auth.session.role, 'UPDATE', `jornal:${article.id}`, {
      title: article.title,
      visibility: article.visibility,
    })
    return ok({ article })
  } catch (error) {
    return err(error instanceof Error ? error.message : 'Falha ao atualizar', 400)
  }
}
