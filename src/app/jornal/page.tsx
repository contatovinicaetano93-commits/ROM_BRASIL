'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { IntranetPage } from '../_components/intranet/IntranetPage'
import { PanelButton, SectionCard } from '../_components/ui'
import { useClientSession } from '../_components/SessionProvider'
import {
  JORNAL_EDITORIAS,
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
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

export default function JornalPage() {
  const { session } = useClientSession()
  const [articles, setArticles] = useState<Article[]>([])
  const [editoria, setEditoria] = useState<JornalEditoria | 'todas'>('todas')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [coverUrl, setCoverUrl] = useState('')
  const canPublish =
    session != null &&
    (!session.auth_enabled || Boolean(session.canPublish) || session.role === 'admin' || session.role === 'mkt')

  useEffect(() => {
    const controller = new AbortController()
    const params = editoria === 'todas' ? '' : `?editoria=${editoria}`
    fetch(`/api/jornal${params}`, { credentials: 'include', cache: 'no-store', signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        if (!controller.signal.aborted) setArticles(json.data?.articles ?? [])
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        if (err instanceof DOMException && err.name === 'AbortError') return
        setArticles([])
      })
    return () => controller.abort()
  }, [editoria])

  const published = useMemo(() => articles.filter((item) => item.published_at), [articles])
  const drafts = useMemo(() => articles.filter((item) => !item.published_at), [articles])

  async function onCoverFile(file: File | undefined) {
    if (!file) return
    setError(null)
    const form = new FormData()
    form.set('file', file)
    const res = await fetch('/api/jornal/upload', { method: 'POST', credentials: 'include', body: form })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) {
      setError(json.error ?? 'Não foi possível enviar a capa. Cole uma URL.')
      return
    }
    setCoverUrl(json.data?.url ?? '')
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formEl = e.currentTarget
    setSaving(true)
    setError(null)
    const form = new FormData(formEl)
    const res = await fetch('/api/jornal', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        title: form.get('title'),
        excerpt: form.get('excerpt'),
        body: form.get('body'),
        editoria: form.get('editoria'),
        visibility: form.get('visibility'),
        author_name: form.get('author_name'),
        cover_url: coverUrl || form.get('cover_url') || null,
      }),
    })
    const json = await res.json()
    setSaving(false)
    if (!res.ok) {
      setError(json.error ?? 'Falha ao publicar')
      return
    }
    const created = json.data.article as Article
    if (editoria === 'todas' || created.editoria === editoria) {
      setArticles((prev) => [created, ...prev])
    }
    setCoverUrl('')
    formEl.reset()
  }

  return (
    <IntranetPage
      kicker="Cultura"
      title="Jornal Rom"
      subtitle="O jornal interno da unidade. Comunicados, aniversários, campanhas e o que a equipe precisa saber — no tom do grupo, com arquivo para consultar depois."
      actions={
        <Link href="/empresa" className="text-sm text-gold-strong hover:underline">
          Eventos e políticas
        </Link>
      }
    >
      <div className="flex flex-wrap gap-2">
        <FilterChip active={editoria === 'todas'} onClick={() => setEditoria('todas')} label="Todas" />
        {JORNAL_EDITORIAS.map((key) => (
          <FilterChip
            key={key}
            active={editoria === key}
            onClick={() => setEditoria(key)}
            label={jornalEditoriaLabel(key)}
          />
        ))}
      </div>

      {canPublish && drafts.length > 0 ? (
        <SectionCard title="Rascunhos" badge={<span className="text-xs text-muted">{drafts.length}</span>}>
          <ul className="space-y-3">
            {drafts.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </ul>
        </SectionCard>
      ) : null}

      <SectionCard title="Edição" badge={<span className="text-xs text-muted">{published.length}</span>}>
        {published.length === 0 ? (
          <p className="text-sm text-muted">Ainda não há matérias nesta editoria.</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {published.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </ul>
        )}
      </SectionCard>

      {canPublish ? (
        <SectionCard title="Publicar matéria">
          <p className="mb-3 text-sm text-muted">
            Quem publica: marketing, RH, gerentes e assessoria — pela flag de publicação em Gestão de usuário.
          </p>
          <form onSubmit={onSubmit} className="grid gap-3">
            <input
              name="title"
              required
              placeholder="Título"
              className="rounded-xl border border-border bg-background px-3 py-2"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <select name="editoria" className="rounded-xl border border-border bg-background px-3 py-2" defaultValue="comunicados">
                {JORNAL_EDITORIAS.map((key) => (
                  <option key={key} value={key}>
                    {jornalEditoriaLabel(key)}
                  </option>
                ))}
              </select>
              <select name="visibility" className="rounded-xl border border-border bg-background px-3 py-2" defaultValue="interno">
                <option value="interno">Interno — só a equipe</option>
                <option value="publico">Público — pode ir ao site</option>
              </select>
            </div>
            <input
              name="excerpt"
              placeholder="Linha de apoio"
              className="rounded-xl border border-border bg-background px-3 py-2"
            />
            <textarea
              name="body"
              rows={6}
              placeholder="Texto da matéria"
              className="rounded-xl border border-border bg-background px-3 py-2"
            />
            <input
              name="author_name"
              placeholder="Assinatura (ex.: Gestão ROM Concept)"
              defaultValue="Gestão ROM Concept"
              className="rounded-xl border border-border bg-background px-3 py-2"
            />
            <input
              name="cover_url"
              value={coverUrl}
              onChange={(e) => setCoverUrl(e.target.value)}
              placeholder="URL da capa — ou envie o arquivo abaixo"
              className="rounded-xl border border-border bg-background px-3 py-2"
            />
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void onCoverFile(e.target.files?.[0])}
              className="text-sm"
            />
            {error ? <p className="text-sm text-danger">{error}</p> : null}
            <div>
              <PanelButton type="submit" disabled={saving}>
                {saving ? 'Publicando…' : 'Publicar no Jornal'}
              </PanelButton>
            </div>
          </form>
        </SectionCard>
      ) : null}
    </IntranetPage>
  )
}

function FilterChip({
  active,
  label,
  onClick,
}: {
  active: boolean
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        active
          ? 'rounded-full bg-foreground px-3 py-1.5 text-xs font-medium text-background'
          : 'rounded-full border border-border bg-card px-3 py-1.5 text-xs text-foreground hover:border-foreground/40'
      }
    >
      {label}
    </button>
  )
}

function ArticleCard({ article }: { article: Article }) {
  return (
    <li className="overflow-hidden rounded-2xl border border-border bg-background">
      <Link href={`/jornal/${article.id}`} className="block">
        {article.cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={article.cover_url} alt="" className="h-40 w-full object-cover" />
        ) : (
          <div className="flex h-24 items-end bg-[#f4efe7] px-4 py-3">
            <span className="text-[0.65rem] uppercase tracking-[0.2em] text-gold">
              {jornalEditoriaLabel(article.editoria)}
            </span>
          </div>
        )}
        <div className="px-4 py-3">
          <p className="text-[0.65rem] uppercase tracking-[0.2em] text-gold">
            {jornalEditoriaLabel(article.editoria)} · {jornalVisibilityLabel(article.visibility)}
          </p>
          <p className="mt-1 text-sm font-medium">{article.title}</p>
          <p className="mt-1 text-sm text-muted">{article.excerpt || article.body.slice(0, 140)}</p>
          <p className="mt-2 text-xs text-muted">
            {article.author_name || 'Gestão ROM Concept'} · {formatDate(article.published_at)}
          </p>
        </div>
      </Link>
    </li>
  )
}
