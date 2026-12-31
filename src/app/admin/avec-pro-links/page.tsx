'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { IntranetPage } from '../../_components/intranet/IntranetPage'
import { SectionCard } from '../../_components/ui'
import { apiFetch } from '@/lib/api-client'

type Issue = {
  kind: string
  employee_id: string | null
  email: string | null
  employee_name: string | null
  professional_name: string | null
  avec_pro_id: string | null
  detail: string
  candidates: string[]
}

type Diagnostic = {
  issues: Issue[]
  ambiguous_avec_names: { avec_name: string; candidates: string[] }[]
  roster_size: number
  employees_checked: number
}

const KIND_LABEL: Record<string, string> = {
  unlinked: 'Sem vínculo',
  missing_avec_pro_id: 'Sem avec_pro_id',
  id_not_in_roster: 'Id fora do roster',
  name_id_mismatch: 'Nome e id divergem',
  ambiguous_name: 'Nome ambíguo',
  duplicate_avec_pro_id: 'Id duplicado',
  homonym_first_name: 'Prenome compartilhado',
}

export default function AvecProLinksDiagnosticPage() {
  const [data, setData] = useState<Diagnostic | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    apiFetch('/api/admin/avec-pro-link-diagnostic')
      .then(async (res) => {
        const json = (await res.json()) as { data?: Diagnostic; error?: string }
        if (!res.ok) throw new Error(json.error ?? 'Falha ao carregar diagnóstico')
        setData(json.data ?? null)
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Falha ao carregar diagnóstico')
      })
  }, [])

  return (
    <IntranetPage
      kicker="Admin"
      title="Vínculos Avec dos profissionais"
      subtitle="Somente leitura. Use Gestão de usuário para corrigir nome e avec_pro_id."
      actions={
        <Link href="/pessoas" className="text-sm text-gold hover:underline">
          Gestão de usuário
        </Link>
      }
    >
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {!data && !error ? <p className="text-sm text-muted">Carregando…</p> : null}
      {data ? (
        <>
          <p className="text-sm text-muted">
            {data.employees_checked} cadastros ativos · roster {data.roster_size} ·{' '}
            {data.issues.length} alertas · {data.ambiguous_avec_names.length} nomes Avec ambíguos
          </p>
          <SectionCard title="Perfis">
            {data.issues.length === 0 ? (
              <p className="text-sm text-muted">Nenhum alerta nos cadastros ativos.</p>
            ) : (
              <ul className="divide-y divide-border">
                {data.issues.map((issue, index) => (
                  <li key={`${issue.kind}-${issue.employee_id ?? 'x'}-${index}`} className="py-3">
                    <p className="text-xs uppercase tracking-wide text-muted">
                      {KIND_LABEL[issue.kind] ?? issue.kind}
                    </p>
                    <p className="text-sm font-medium">
                      {issue.employee_name ?? '—'}{' '}
                      <span className="font-normal text-muted">{issue.email}</span>
                    </p>
                    <p className="text-sm">{issue.detail}</p>
                    <p className="text-xs text-muted">
                      Avec: {issue.professional_name ?? '—'}
                      {issue.avec_pro_id ? ` · id ${issue.avec_pro_id}` : ''}
                    </p>
                    {issue.candidates.length > 0 ? (
                      <p className="text-xs text-muted">Candidatos: {issue.candidates.join(' · ')}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
          <SectionCard title="Nomes Avec ambíguos na base">
            {data.ambiguous_avec_names.length === 0 ? (
              <p className="text-sm text-muted">Nenhum apelido/nome da base ficou sem dono único.</p>
            ) : (
              <ul className="divide-y divide-border">
                {data.ambiguous_avec_names.map((row) => (
                  <li key={row.avec_name} className="py-2 text-sm">
                    <span className="font-medium">{row.avec_name}</span>
                    {row.candidates.length > 0 ? (
                      <span className="text-muted"> → {row.candidates.join(' · ')}</span>
                    ) : (
                      <span className="text-muted"> → sem candidato único no roster</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </>
      ) : null}
    </IntranetPage>
  )
}
