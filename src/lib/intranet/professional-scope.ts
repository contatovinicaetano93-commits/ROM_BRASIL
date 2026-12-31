import type { AuthSession } from '@/lib/auth'
import { getSql } from '@/lib/db'
import { namesLooselyMatch, occupancyMergeKey } from '@/lib/director-report/match-pro'
import { listDirectorProfessionals } from '@/lib/director-report/professionals'
import { findEmployeeById } from '@/lib/employees'
import {
  avecNameBelongsToProfessional,
  identityFromProfessionalName,
  resolveEmployeeAvecIdentity,
  splitAvecProfessionalNameList,
  type AvecProfessionalIdentity,
  type AvecRosterPerson,
} from '@/lib/intranet/avec-pro-identity'

function currentRoster(): AvecRosterPerson[] {
  return listDirectorProfessionals(true)
}

function identityForScope(professionalName: string): AvecProfessionalIdentity {
  return identityFromProfessionalName(professionalName, currentRoster())
}

/**
 * Nome Avec vinculado ao colaborador logado.
 * Prefere `avec_pro_id` (id estável do roster) e só então o nome.
 * Com vínculo, a carteira de Contatos é só quem tem esse profissional
 * como preferência (cabelo/manicure) — inclusive Dono/financeiro com vínculo Avec
 * (ex.: Romeu). Quem ele só atendeu uma vez, com preferido de outro, não entra.
 * Agenda / Meu dia continuam filtrando pelo nome no serviço do dia.
 * Sem vínculo, Recepção/staff vê a base da unidade.
 */
export async function resolveSessionProfessionalScope(
  session: AuthSession | null | undefined,
): Promise<string | null> {
  if (!session?.employeeId) return null
  const employee = await findEmployeeById(session.employeeId)
  if (!employee) return null
  const identity = resolveEmployeeAvecIdentity(employee, currentRoster())
  return identity?.name ?? null
}

/** Compara nomes de profissional com a mesma chave do relatório (acentos/case). */
export function professionalNamesMatch(
  a: string | null | undefined,
  b: string | null | undefined,
): boolean {
  const ka = a ? occupancyMergeKey(a) : ''
  const kb = b ? occupancyMergeKey(b) : ''
  if (!ka || !kb) return false
  return ka === kb
}

/**
 * Match amplo legado (chave canônica OU nomes frouxos).
 * A carteira e a agenda usam dono único no roster/`avec_pro_id`.
 * Este helper permanece para testes e diagnóstico do match antigo.
 */
export function professionalNameOwns(
  candidateName: string | null | undefined,
  sessionProfessionalName: string,
): boolean {
  const raw = candidateName?.trim()
  if (!raw) return false
  if (ownsSingleProfessionalName(raw, sessionProfessionalName)) return true
  const parts = splitProfessionalNameList(raw)
  if (parts.length <= 1) return false
  return parts.some((part) => ownsSingleProfessionalName(part, sessionProfessionalName))
}

function ownsSingleProfessionalName(raw: string, sessionProfessionalName: string): boolean {
  if (professionalNamesMatch(raw, sessionProfessionalName)) return true
  return namesLooselyMatch(occupancyMergeKey(raw), occupancyMergeKey(sessionProfessionalName))
}

/**
 * Avec às vezes grava vários profissionais numa única string
 * (`"ALINE,ROMEU FELIPE"`). Quebra por vírgula / barra / ponto-e-vírgula.
 */
export function splitProfessionalNameList(raw: string): string[] {
  return splitAvecProfessionalNameList(raw)
}

/** Nomes brutos na base que pertencem de forma única ao profissional da sessão. */
export async function listMatchingProfessionalNameVariants(
  professionalName: string,
): Promise<string[]> {
  const name = professionalName.trim()
  if (!name) return []
  const roster = currentRoster()
  const identity = identityFromProfessionalName(name, roster)
  const sql = getSql()
  const rows = (await sql`
    select distinct trim(n) as name from (
      select professional_name as n from client_services
      where professional_name is not null and trim(professional_name) <> ''
      union
      select professional_name as n from client_service_visits
      where professional_name is not null and trim(professional_name) <> ''
      union
      select preferred_hairstylist as n from contacts
      where preferred_hairstylist is not null and trim(preferred_hairstylist) <> ''
      union
      select preferred_manicurist as n from contacts
      where preferred_manicurist is not null and trim(preferred_manicurist) <> ''
    ) names
    where trim(n) <> ''
  `) as { name: string }[]

  const matched = new Set<string>()
  matched.add(identity.name)
  matched.add(name)
  for (const row of rows) {
    const candidate = row.name?.trim()
    if (!candidate) continue
    if (avecNameBelongsToProfessional(candidate, identity, roster)) matched.add(candidate)
  }
  return [...matched]
}

/**
 * Variantes de um único profissional (sem listas Avec "A,B,C") — usadas em preferred_*.
 */
export function preferredProfessionalNameVariants(variants: readonly string[]): string[] {
  return variants.filter((v) => {
    const name = v.trim()
    if (!name) return false
    return splitProfessionalNameList(name).length === 1
  })
}

/**
 * Contatos do profissional = carteira de preferência (cabelo ou manicure)
 * nas variantes de nome Avec do vínculo. Não inclui quem só aparece em
 * serviço/visita histórico (evita clientes com preferido de outro pro).
 */
export async function listContactIdsOwnedByProfessional(
  professionalName: string,
): Promise<string[]> {
  const variants = preferredProfessionalNameVariants(
    await listMatchingProfessionalNameVariants(professionalName),
  )
  if (variants.length === 0) return []
  const sql = getSql()
  const rows = (await sql`
    select distinct c.id
    from contacts c
    where c.anonymized_at is null
      and (
        trim(coalesce(c.preferred_hairstylist, '')) in ${sql(variants)}
        or trim(coalesce(c.preferred_manicurist, '')) in ${sql(variants)}
      )
  `) as { id: string }[]
  return rows.map((row) => row.id)
}

export async function contactBelongsToProfessional(
  contactId: string,
  professionalName: string,
): Promise<boolean> {
  const variants = preferredProfessionalNameVariants(
    await listMatchingProfessionalNameVariants(professionalName),
  )
  if (variants.length === 0) return false
  const sql = getSql()
  const rows = (await sql`
    select 1 as ok
    from contacts c
    where c.id = ${contactId}::uuid
      and c.anonymized_at is null
      and (
        trim(coalesce(c.preferred_hairstylist, '')) in ${sql(variants)}
        or trim(coalesce(c.preferred_manicurist, '')) in ${sql(variants)}
      )
    limit 1
  `) as { ok: number }[]
  return rows.length > 0
}

/** Filtra linhas de agenda/pipeline pelo profissional dono único no roster. */
export function filterByProfessionalName<T extends { professional_name?: string | null }>(
  rows: readonly T[],
  professionalName: string,
): T[] {
  const roster = currentRoster()
  const identity = identityForScope(professionalName)
  return rows.filter((row) =>
    avecNameBelongsToProfessional(row.professional_name, identity, roster),
  )
}

/** Filtra playbook / filas para só contatos do profissional. */
export function filterByOwnedContactIds<T extends { contact_id: string }>(
  rows: readonly T[],
  ownedIds: readonly string[],
): T[] {
  if (ownedIds.length === 0) return []
  const owned = new Set(ownedIds)
  return rows.filter((row) => owned.has(row.contact_id))
}

/** Chave de cache estável (acentos/case) para escopo por profissional. */
export function professionalScopeCacheKey(professionalName: string | null): string {
  if (!professionalName) return 'all'
  const identity = identityFromProfessionalName(professionalName, currentRoster())
  if (identity.avecProId) return `id:${identity.avecProId}`
  const key = occupancyMergeKey(identity.name)
  return key || 'all'
}
