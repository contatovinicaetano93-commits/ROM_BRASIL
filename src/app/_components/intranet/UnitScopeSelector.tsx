'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

type Selection = 'brasil' | 'iguatemi' | 'all'

type UnitContextPayload = {
  enabled: boolean
  can_select: boolean
  selection: Selection
  allowed_selections: Selection[]
}

const LABELS: Record<Selection, string> = {
  brasil: 'Brasil',
  iguatemi: 'Iguatemi',
  all: 'Todas as unidades',
}

export function UnitScopeSelector() {
  const router = useRouter()
  const [ctx, setCtx] = useState<UnitContextPayload | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetch('/api/unit-context', { credentials: 'include', cache: 'no-store' })
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled) setCtx((json.data as UnitContextPayload) ?? null)
      })
      .catch(() => {
        if (!cancelled) setCtx(null)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (!ctx?.enabled || !ctx.can_select) return null

  return (
    <label className="flex items-center gap-1.5 text-xs text-muted">
      <span className="hidden sm:inline">Unidade</span>
      <select
        className="h-9 max-w-[11rem] rounded-full border border-border bg-background px-2 text-sm text-foreground"
        value={ctx.selection}
        disabled={saving}
        aria-label="Selecionar unidade"
        onChange={async (event) => {
          const next = event.target.value as Selection
          setSaving(true)
          try {
            const res = await fetch('/api/unit-context', {
              method: 'POST',
              credentials: 'include',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ unit: next }),
            })
            if (res.ok) {
              const json = await res.json()
              setCtx((json.data as UnitContextPayload) ?? ctx)
              router.refresh()
            }
          } finally {
            setSaving(false)
          }
        }}
      >
        {ctx.allowed_selections.map((value) => (
          <option key={value} value={value}>
            {LABELS[value]}
          </option>
        ))}
      </select>
    </label>
  )
}
