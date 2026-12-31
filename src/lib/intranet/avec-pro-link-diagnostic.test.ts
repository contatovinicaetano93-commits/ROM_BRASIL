import { describe, expect, it } from 'vitest'
import { diagnoseAvecProfessionalLinks } from '@/lib/intranet/avec-pro-link-diagnostic'
import type { AvecRosterPerson } from '@/lib/intranet/avec-pro-identity'

const ROSTER: AvecRosterPerson[] = [
  { name: 'Alison Alvarez', avec_pro_id: '564702' },
  { name: 'Alisson De Souza Oliveira', avec_pro_id: '1005844' },
  { name: 'Aline Jabur', avec_pro_id: '925164' },
  { name: 'Aline Bispo Pereira', avec_pro_id: '1079032' },
]

describe('diagnoseAvecProfessionalLinks', () => {
  it('marca nome/id cruzados, id duplicado e apelido ambíguo', () => {
    const report = diagnoseAvecProfessionalLinks(
      [
        {
          id: 'e1',
          email: 'alison@rom.test',
          name: 'Alison',
          status: 'active',
          professional_name: 'Alisson De Souza Oliveira',
          avec_pro_id: '564702',
        },
        {
          id: 'e2',
          email: 'aline@rom.test',
          name: 'Aline',
          status: 'active',
          professional_name: 'Aline',
          avec_pro_id: null,
        },
        {
          id: 'e3',
          email: 'copia@rom.test',
          name: 'Copia',
          status: 'active',
          professional_name: 'Aline Jabur',
          avec_pro_id: '925164',
        },
        {
          id: 'e4',
          email: 'jabur@rom.test',
          name: 'Aline Jabur',
          status: 'active',
          professional_name: 'Aline Jabur',
          avec_pro_id: '925164',
        },
        {
          id: 'e5',
          email: 'solto@rom.test',
          name: 'Sem vinculo',
          status: 'active',
          professional_name: null,
          avec_pro_id: null,
        },
      ],
      ROSTER,
      ['Aline', 'Alison', 'Alison Alvarez'],
    )

    const kinds = report.issues.map((issue) => issue.kind)
    expect(kinds).toContain('name_id_mismatch')
    expect(kinds).toContain('ambiguous_name')
    expect(kinds).toContain('missing_avec_pro_id')
    expect(kinds).toContain('duplicate_avec_pro_id')
    expect(kinds).toContain('unlinked')
    expect(report.ambiguous_avec_names.map((row) => row.avec_name)).toEqual(['Aline'])
    expect(report.ambiguous_avec_names[0]?.candidates.length).toBeGreaterThan(1)
  })
})
