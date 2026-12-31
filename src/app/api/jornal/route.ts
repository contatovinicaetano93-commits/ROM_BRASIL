import { NextRequest } from 'next/server'
import { err, ok } from '@/lib/api-response'
import { requirePublisher, requireSession } from '@/lib/auth'
import { AuditLogger } from '@/lib/audit'
import { notifyIntranet } from '@/lib/cms'
import { createJornalArticle, listJornalArticles } from '@/lib/jornal'
import {
  isJornalEditoria,
  isJornalVisibility,
  parseJornalEditoria,
  parseJornalVisibility,
} from '@/lib/jornal/editorias'

export async function GET(req: NextRequest) {
  const auth = await requireSession(req)
  if (!auth.ok) return err(auth.message, auth.status)
  const url = new URL(req.url)
  const editoriaRaw = url.searchParams.get('editoria')
  const editoria = editoriaRaw && isJornalEditoria(editoriaRaw) ? editoriaRaw : undefined
  const includeDrafts = Boolean(auth.session.canPublish)
  try {
    const articles = await listJornalArticles({ editoria, includeDrafts })
    return ok({ articles, canPublish: auth.session.canPublish })
  } catch (error) {
    return err(error instanceof Error ? error.message : 'Falha ao ler o Jornal Rom', 500)
  }
}

export async function POST(req: NextRequest) {
  const auth = await requirePublisher(req)
  if (!auth.ok) return err(auth.message, auth.status)
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') return err('Dados inválidos', 400)
  const title = typeof body.title === 'string' ? body.title.trim() : ''
  if (!title) return err('Título é obrigatório', 400)
  if (body.editoria != null && !isJornalEditoria(body.editoria)) {
    return err('Editoria inválida', 400)
  }
  if (body.visibility != null && !isJornalVisibility(body.visibility)) {
    return err('Visibilidade inválida', 400)
  }
  try {
    const published = body.publish !== false
    const article = await createJornalArticle({
      title,
      body: typeof body.body === 'string' ? body.body : '',
      excerpt: typeof body.excerpt === 'string' ? body.excerpt : '',
      cover_url: typeof body.cover_url === 'string' && body.cover_url.trim() ? body.cover_url.trim() : null,
      editoria: parseJornalEditoria(body.editoria),
      visibility: parseJornalVisibility(body.visibility),
      author_name:
        typeof body.author_name === 'string' && body.author_name.trim()
          ? body.author_name.trim()
          : auth.session.displayName || 'Gestão ROM Concept',
      author_id: auth.session.employeeId,
      publish: published,
    })
    if (published) {
      try {
        await notifyIntranet({
          title: article.title,
          body: article.excerpt || `Nova matéria · ${article.editoria}`,
          href: `/jornal/${article.id}`,
        })
        await AuditLogger.log(auth.session.user, auth.session.role, 'PUBLISH', `jornal:${article.id}`, {
          title: article.title,
          editoria: article.editoria,
          visibility: article.visibility,
        })
      } catch {
        // A matéria já está gravada; falha de aviso/auditoria não pode virar erro de publicação.
      }
    }
    return ok({ article }, undefined, 201)
  } catch (error) {
    return err(error instanceof Error ? error.message : 'Falha ao publicar', 400)
  }
}
