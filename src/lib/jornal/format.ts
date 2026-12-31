import {
  JORNAL_TAGLINE,
  jornalEditoriaLabel,
  type JornalEditoria,
  type JornalVisibility,
} from '@/lib/jornal/editorias'

export type JornalCopyInput = {
  title: string
  body: string
  excerpt?: string
  editoria: JornalEditoria
  author_name: string
  visibility: JornalVisibility
}

function trimBlock(value: string): string {
  return value.replace(/\r\n/g, '\n').trim()
}

function withTagline(text: string): string {
  if (text.includes(JORNAL_TAGLINE)) return text
  return `${text}\n\n_${JORNAL_TAGLINE}_`
}

/** Texto pronto para colar no grupo de WhatsApp (*negrito*, _itálico_). */
export function formatWhatsAppArticle(article: JornalCopyInput): string {
  const title = trimBlock(article.title)
  const body = trimBlock(article.body)
  const author = trimBlock(article.author_name) || 'Gestão ROM Concept'
  const heading = `*${title}*`
  const parts = [heading]
  if (body) parts.push(body)
  parts.push(author)
  return withTagline(parts.join('\n\n'))
}

/** Legenda sugerida para Instagram — só faz sentido em matéria pública. */
export function formatInstagramCaption(article: JornalCopyInput): string | null {
  if (article.visibility !== 'publico') return null
  const title = trimBlock(article.title)
  const excerpt = trimBlock(article.excerpt ?? '')
  const body = trimBlock(article.body)
  const lead = excerpt || body.split('\n').find((line) => line.trim()) || ''
  const editoria = jornalEditoriaLabel(article.editoria)
  const lines = [title]
  if (lead) lines.push('', lead)
  lines.push('', JORNAL_TAGLINE, '', `#ROMConcept #ROMBrasil #${editoria.replace(/\s+/g, '')}`)
  return lines.join('\n')
}
