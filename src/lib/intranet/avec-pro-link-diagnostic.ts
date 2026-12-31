import { occupancyMergeKey, significantNameTokens } from '@/lib/director-report/match-pro'
import {
  resolveUniqueAvecProfessional,
  type AvecRosterPerson,
} from '@/lib/intranet/avec-pro-identity'

export type DiagnosticEmployee = {
  id: string
  email: string
  name: string
  status: string
  professional_name: string | null | undefined
  avec_pro_id: string | null | undefined
}

export type AvecProLinkIssueKind =
  | 'unlinked'
  | 'missing_avec_pro_id'
  | 'id_not_in_roster'
  | 'name_id_mismatch'
  | 'ambiguous_name'
  | 'duplicate_avec_pro_id'
  | 'homonym_first_name'

export type AvecProLinkIssue = {
  kind: AvecProLinkIssueKind
  employee_id: string | null
  email: string | null
  employee_name: string | null
  professional_name: string | null
  avec_pro_id: string | null
  detail: string
  candidates: string[]
}

export type AmbiguousAvecName = {
  avec_name: string
  candidates: string[]
}

export type AvecProLinkDiagnostic = {
  issues: AvecProLinkIssue[]
  ambiguous_avec_names: AmbiguousAvecName[]
  roster_size: number
  employees_checked: number
}

function rosterLabel(person: AvecRosterPerson): string {
  const id = person.avec_pro_id?.trim()
  return id ? `${person.name} #${id}` : person.name
}

function firstNameCollisions(roster: readonly AvecRosterPerson[]): Map<string, AvecRosterPerson[]> {
  const byFirst = new Map<string, AvecRosterPerson[]>()
  for (const person of roster) {
    const first = significantNameTokens(occupancyMergeKey(person.name))[0]
    if (!first) continue
    const list = byFirst.get(first) ?? []
    list.push(person)
    byFirst.set(first, list)
  }
  return byFirst
}

/**
 * Diagnóstico só-leitura: perfis com vínculo Avec errado, ambíguo ou ausente.
 * Não altera banco.
 */
export function diagnoseAvecProfessionalLinks(
  employees: readonly DiagnosticEmployee[],
  roster: readonly AvecRosterPerson[],
  avecNamesInDb: readonly string[] = [],
): AvecProLinkDiagnostic {
  const issues: AvecProLinkIssue[] = []
  const active = employees.filter((person) => person.status === 'active')
  const byId = new Map<string, DiagnosticEmployee[]>()

  for (const person of active) {
    const id = person.avec_pro_id?.trim()
    if (!id) continue
    const list = byId.get(id) ?? []
    list.push(person)
    byId.set(id, list)
  }

  for (const [id, group] of byId) {
    if (group.length < 2) continue
    for (const person of group) {
      issues.push({
        kind: 'duplicate_avec_pro_id',
        employee_id: person.id,
        email: person.email,
        employee_name: person.name,
        professional_name: person.professional_name?.trim() || null,
        avec_pro_id: id,
        detail: `avec_pro_id ${id} está em ${group.length} cadastros ativos`,
        candidates: group.map((item) => item.email),
      })
    }
  }

  const collisions = firstNameCollisions(roster)

  for (const person of active) {
    const storedName = person.professional_name?.trim() || null
    const storedId = person.avec_pro_id?.trim() || null
    if (!storedName && !storedId) {
      issues.push({
        kind: 'unlinked',
        employee_id: person.id,
        email: person.email,
        employee_name: person.name,
        professional_name: null,
        avec_pro_id: null,
        detail: 'Cadastro ativo sem professional_name e sem avec_pro_id',
        candidates: [],
      })
      continue
    }

    if (storedName && !storedId) {
      issues.push({
        kind: 'missing_avec_pro_id',
        employee_id: person.id,
        email: person.email,
        employee_name: person.name,
        professional_name: storedName,
        avec_pro_id: null,
        detail: 'Tem nome Avec, mas falta avec_pro_id — o vínculo fica só no nome',
        candidates: [],
      })
    }

    if (storedId) {
      const rosterHits = roster.filter((item) => item.avec_pro_id?.trim() === storedId)
      if (rosterHits.length === 0) {
        issues.push({
          kind: 'id_not_in_roster',
          employee_id: person.id,
          email: person.email,
          employee_name: person.name,
          professional_name: storedName,
          avec_pro_id: storedId,
          detail: `avec_pro_id ${storedId} não está no roster ativo desta unidade`,
          candidates: [],
        })
      } else if (storedName) {
        const nameHit = resolveUniqueAvecProfessional(storedName, roster)
        const idHit = rosterHits.length === 1 ? rosterHits[0]! : null
        if (idHit && nameHit && nameHit.avec_pro_id?.trim() !== storedId) {
          issues.push({
            kind: 'name_id_mismatch',
            employee_id: person.id,
            email: person.email,
            employee_name: person.name,
            professional_name: storedName,
            avec_pro_id: storedId,
            detail: `Nome aponta para ${rosterLabel(nameHit)}, id aponta para ${rosterLabel(idHit)}`,
            candidates: [rosterLabel(nameHit), rosterLabel(idHit)],
          })
        }
      }
    }

    if (storedName) {
      const unique = resolveUniqueAvecProfessional(storedName, roster)
      if (!unique) {
        const first = significantNameTokens(occupancyMergeKey(storedName))[0]
        const candidates = (first ? collisions.get(first) : undefined) ?? []
        issues.push({
          kind: 'ambiguous_name',
          employee_id: person.id,
          email: person.email,
          employee_name: person.name,
          professional_name: storedName,
          avec_pro_id: storedId,
          detail: `Nome "${storedName}" não resolve para um único profissional do roster`,
          candidates: candidates.map(rosterLabel),
        })
      } else {
        const first = significantNameTokens(occupancyMergeKey(unique.name))[0]
        const group = first ? collisions.get(first) : undefined
        if (group && group.length > 1) {
          issues.push({
            kind: 'homonym_first_name',
            employee_id: person.id,
            email: person.email,
            employee_name: person.name,
            professional_name: storedName,
            avec_pro_id: storedId ?? unique.avec_pro_id?.trim() ?? null,
            detail: `Prenome compartilhado no roster (${group.length} pessoas)`,
            candidates: group.map(rosterLabel),
          })
        }
      }
    }
  }

  const ambiguous_avec_names: AmbiguousAvecName[] = []
  const seen = new Set<string>()
  for (const raw of avecNamesInDb) {
    const name = raw.trim()
    if (!name) continue
    const key = occupancyMergeKey(name)
    if (!key || seen.has(key)) continue
    seen.add(key)
    if (resolveUniqueAvecProfessional(name, roster)) continue
    const first = significantNameTokens(key)[0]
    const candidates = (first ? collisions.get(first) : undefined) ?? []
    if (candidates.length === 0 && !first) continue
    ambiguous_avec_names.push({
      avec_name: name,
      candidates: candidates.map(rosterLabel),
    })
  }

  return {
    issues,
    ambiguous_avec_names,
    roster_size: roster.length,
    employees_checked: active.length,
  }
}
