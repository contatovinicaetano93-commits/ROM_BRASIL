import {
  firstAndLastTokenKey,
  namesLooselyMatch,
  occupancyMergeKey,
  significantNameTokens,
} from '@/lib/director-report/match-pro'

/** Pessoa do roster Avec usada para resolver identidade estável. */
export type AvecRosterPerson = {
  name: string
  avec_pro_id: string | null | undefined
}

export type AvecProfessionalIdentity = {
  name: string
  avecProId: string | null
}

function rosterId(person: AvecRosterPerson): string | null {
  const id = person.avec_pro_id?.trim()
  return id || null
}

function sameRosterPerson(a: AvecRosterPerson, b: AvecRosterPerson): boolean {
  const idA = rosterId(a)
  const idB = rosterId(b)
  if (idA && idB) return idA === idB
  return occupancyMergeKey(a.name) === occupancyMergeKey(b.name)
}

function uniqueHit<T>(hits: readonly T[]): T | null {
  return hits.length === 1 ? hits[0]! : null
}

/**
 * Avec às vezes grava vários profissionais numa única string
 * (`"ALINE,ROMEU FELIPE"`). Quebra por vírgula / barra / ponto-e-vírgula.
 */
export function splitAvecProfessionalNameList(raw: string): string[] {
  return raw
    .split(/[,;/|]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
}

/**
 * Resolve um nome/apelido/id Avec para no máximo um profissional do roster.
 * Empate (homônimo, apelido compartilhado) → null: não adivinha.
 *
 * Ordem: avec_pro_id → nome canônico → first+last → prenome exato → match frouxo.
 * Prenome exato vem antes do frouxo para `Alison` não cair em `Alisson`.
 */
export function resolveUniqueAvecProfessional(
  raw: string | null | undefined,
  roster: readonly AvecRosterPerson[],
): AvecRosterPerson | null {
  const value = raw?.trim()
  if (!value || roster.length === 0) return null

  const byId = roster.filter((person) => rosterId(person) === value)
  const idHit = uniqueHit(byId)
  if (idHit) return idHit
  if (byId.length > 1) return null

  const key = occupancyMergeKey(value)
  if (!key) return null

  const exact = roster.filter((person) => occupancyMergeKey(person.name) === key)
  const exactHit = uniqueHit(exact)
  if (exactHit) return exactHit
  if (exact.length > 1) return null

  const fl = firstAndLastTokenKey(key)
  if (fl) {
    const flHits = roster.filter(
      (person) => firstAndLastTokenKey(occupancyMergeKey(person.name)) === fl,
    )
    const flHit = uniqueHit(flHits)
    if (flHit) return flHit
    if (flHits.length > 1) return null
  }

  const tokens = significantNameTokens(key)
  if (tokens.length === 1) {
    const nick = tokens[0]!
    const firstHits = roster.filter(
      (person) => significantNameTokens(occupancyMergeKey(person.name))[0] === nick,
    )
    const firstHit = uniqueHit(firstHits)
    if (firstHit) return firstHit
    if (firstHits.length > 1) return null
  }

  const loose = roster.filter((person) =>
    namesLooselyMatch(key, occupancyMergeKey(person.name)),
  )
  return uniqueHit(loose)
}

/**
 * Identidade do colaborador: `avec_pro_id` ganha do nome.
 * Sem id, só aceita nome que case de forma única no roster.
 */
export function resolveEmployeeAvecIdentity(
  employee: {
    professional_name?: string | null
    avec_pro_id?: string | null
  },
  roster: readonly AvecRosterPerson[],
): AvecProfessionalIdentity | null {
  const storedId = employee.avec_pro_id?.trim() || null
  if (storedId) {
    const byId = roster.filter((person) => rosterId(person) === storedId)
    const hit = uniqueHit(byId)
    if (hit) {
      return { name: hit.name, avecProId: rosterId(hit) }
    }
    const storedName = employee.professional_name?.trim()
    if (storedName) return { name: storedName, avecProId: storedId }
    return { name: storedId, avecProId: storedId }
  }

  const storedName = employee.professional_name?.trim()
  if (!storedName) return null
  const hit = resolveUniqueAvecProfessional(storedName, roster)
  if (!hit) return { name: storedName, avecProId: null }
  return { name: hit.name, avecProId: rosterId(hit) }
}

function partBelongsToIdentity(
  part: string,
  identity: AvecProfessionalIdentity,
  roster: readonly AvecRosterPerson[],
): boolean {
  const sessionHit =
    (identity.avecProId
      ? resolveUniqueAvecProfessional(identity.avecProId, roster)
      : null) ?? resolveUniqueAvecProfessional(identity.name, roster)

  const candidateHit = resolveUniqueAvecProfessional(part, roster)
  if (sessionHit && candidateHit) return sameRosterPerson(sessionHit, candidateHit)

  const partKey = occupancyMergeKey(part)
  if (!partKey) return false

  // Candidato ambíguo/desconhecido: só o nome canônico exato entra.
  if (sessionHit) {
    return (
      partKey === occupancyMergeKey(sessionHit.name) ||
      partKey === occupancyMergeKey(identity.name)
    )
  }
  return partKey === occupancyMergeKey(identity.name)
}

/**
 * O nome Avec (preferido / agenda) pertence a este profissional?
 * Lista multi-pro (`A,B`) entra se qualquer parte for deste id.
 */
export function avecNameBelongsToProfessional(
  candidateName: string | null | undefined,
  identity: AvecProfessionalIdentity,
  roster: readonly AvecRosterPerson[],
): boolean {
  const raw = candidateName?.trim()
  if (!raw) return false
  if (partBelongsToIdentity(raw, identity, roster)) return true
  const parts = splitAvecProfessionalNameList(raw)
  if (parts.length <= 1) return false
  return parts.some((part) => partBelongsToIdentity(part, identity, roster))
}

export function identityFromProfessionalName(
  professionalName: string,
  roster: readonly AvecRosterPerson[],
): AvecProfessionalIdentity {
  const hit = resolveUniqueAvecProfessional(professionalName, roster)
  if (!hit) return { name: professionalName.trim(), avecProId: null }
  return { name: hit.name, avecProId: rosterId(hit) }
}
