import 'server-only'

import { getSql } from '@/lib/db'
import { listDirectorProfessionals } from '@/lib/director-report/professionals'
import { listEmployees } from '@/lib/employees'
import {
  diagnoseAvecProfessionalLinks,
  type AvecProLinkDiagnostic,
} from '@/lib/intranet/avec-pro-link-diagnostic'

async function listAvecProfessionalNamesInDb(): Promise<string[]> {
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
  return rows.map((row) => row.name).filter(Boolean)
}

/** Lê colaboradores + nomes Avec. Só SELECT — não grava nada. */
export async function loadAvecProLinkDiagnostic(): Promise<AvecProLinkDiagnostic> {
  const [employees, avecNames] = await Promise.all([
    listEmployees(),
    listAvecProfessionalNamesInDb(),
  ])
  return diagnoseAvecProfessionalLinks(
    employees.map((person) => ({
      id: person.id,
      email: person.email,
      name: person.name,
      status: person.status,
      professional_name: person.professional_name,
      avec_pro_id: person.avec_pro_id,
    })),
    listDirectorProfessionals(true),
    avecNames,
  )
}
