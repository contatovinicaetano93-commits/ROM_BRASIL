'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { IntranetPage } from '../../_components/intranet/IntranetPage'
import { PanelButton, SectionCard } from '../../_components/ui'
import {
  jornalEditoriaLabel,
  jornalVisibilityLabel,
  type JornalEditoria,
  type JornalVisibility,
} from '@/lib/jornal/editorias'

type Article = {
  id: string
  title: string
  excerpt: string
  body: string
  cover_url: string | null
  editoria: JornalEditoria
  visibility: JornalVisibility
  author_name: string
  published_at: string | null
}

function formatDate(iso: string | null): string {
  if (!iso) return 'Rascunho'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

export default function JornalArticlePage() {
  const params = useParams<{ id: string }>()
  const id = params.id
  const [article, setArticle] = useState<Article | null>(null)
  const [whatsapp, setWhatsapp] = useState('')
  const [instagram, setInstagram] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    const controller = new AbortController()
    setArticle(null)
    setWhatsapp('')
    setInstagram(null)
    setError(null)
    fetch(`/api/jornal/${id}`, { credentials: 'include', cache: 'no-store', signal: controller.signal })
      .then(async (r) => {
        const json = await r.json()
        if (!r.ok) throw new Error(json.error ?? 'Matéria não encontrada')
        if (controller.signal.aborted) return
        setArticle(json.data.article)
        setWhatsapp(json.data.whatsapp ?? '')
        setInstagram(json.data.instagram ?? null)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        if (err instanceof DOMException && err.name === 'AbortError') return
        setArticle(null)
        setError(err instanceof Error ? err.message : 'Falha ao abrir a matéria')
      })
    return () => controller.abort()
  }, [id])

  async function copy(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(label)
      window.setTimeout(() => setCopied(null), 2000)
    } catch {
      setError('Não foi possível copiar. Selecione o texto e copie manualmente.')
    }
  }

  if (error && !article) {
    return (
      <IntranetPage kicker="Jornal Rom" title="Matéria">
        <p className="text-sm text-danger">{error}</p>
        <Link href="/jornal" className="text-sm text-gold-strong hover:underline">
          Voltar ao Jornal
        </Link>
      </IntranetPage>
    )
  }

  if (!article) {
    return (
      <IntranetPage kicker="Jornal Rom" title="Carregando…">
        <p className="text-sm text-muted">Abrindo a matéria.</p>
      </IntranetPage>
    )
  }

  return (
    <IntranetPage
      kicker={jornalEditoriaLabel(article.editoria)}
      title={article.title}
      subtitle={`${article.author_name || 'Gestão ROM Concept'} · ${formatDate(article.published_at)} · ${jornalVisibilityLabel(article.visibility)}`}
      actions={
        <Link href="/jornal" className="text-sm text-gold-strong hover:underline">
          Todas as matérias
        </Link>
      }
    >
      {article.cover_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={article.cover_url} alt="" className="max-h-[420px] w-full rounded-2xl object-cover" />
      ) : null}

      <article className="rounded-2xl border border-border bg-card px-5 py-5">
        {article.excerpt ? <p className="mb-4 text-sm text-muted">{article.excerpt}</p> : null}
        <div className="whitespace-pre-wrap text-sm leading-relaxed">{article.body}</div>
        <p className="mt-6 text-sm italic text-gold-strong">Você deseja, o ROM transforma.</p>
      </article>

      <SectionCard title="Copiar para os canais">
        <p className="mb-3 text-sm text-muted">
          Um clique gera o texto no formato do WhatsApp, pronto para colar no grupo de comunicados.
        </p>
        <div className="flex flex-wrap gap-2">
          <PanelButton type="button" onClick={() => void copy('whatsapp', whatsapp)}>
            {copied === 'whatsapp' ? 'WhatsApp copiado' : 'Copiar para WhatsApp'}
          </PanelButton>
          {instagram ? (
            <PanelButton type="button" variant="outline" onClick={() => void copy('instagram', instagram)}>
              {copied === 'instagram' ? 'Legenda copiada' : 'Copiar legenda do Instagram'}
            </PanelButton>
          ) : (
            <p className="self-center text-xs text-muted">Legenda do Instagram só para matérias públicas.</p>
          )}
        </div>
        {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
        <pre className="mt-4 overflow-x-auto whitespace-pre-wrap rounded-xl bg-background px-3 py-3 text-xs text-muted">
          {whatsapp}
        </pre>
      </SectionCard>
    </IntranetPage>
  )
}
