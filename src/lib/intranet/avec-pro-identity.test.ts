import { describe, expect, it } from 'vitest'
import {
  avecNameBelongsToProfessional,
  identityFromProfessionalName,
  resolveEmployeeAvecIdentity,
  resolveUniqueAvecProfessional,
  type AvecRosterPerson,
} from '@/lib/intranet/avec-pro-identity'

const ROSTER: AvecRosterPerson[] = [
  { name: 'Alison Alvarez', avec_pro_id: '564702' },
  { name: 'Alisson De Souza Oliveira', avec_pro_id: '1005844' },
  { name: 'Aline Jabur', avec_pro_id: '925164' },
  { name: 'Aline Bispo Pereira', avec_pro_id: '1079032' },
  { name: 'Lucas Campos De Macedo', avec_pro_id: '564688' },
  { name: 'Lucas Gustavo De Sales E Sales', avec_pro_id: '913492' },
  { name: 'Lucas Rodrigues', avec_pro_id: '564665' },
  { name: 'Romeu Felipe', avec_pro_id: '127335' },
  { name: 'Walter Junior', avec_pro_id: '1110996' },
  { name: 'Walter Martinho Leal Filho Cabeleireiro', avec_pro_id: '603096' },
]

describe('resolveUniqueAvecProfessional', () => {
  it('casa pelo avec_pro_id mesmo com nome diferente', () => {
    expect(resolveUniqueAvecProfessional('564702', ROSTER)?.name).toBe('Alison Alvarez')
  })

  it('apelido Alison vai só para Alison Alvarez, não para Alisson', () => {
    expect(resolveUniqueAvecProfessional('Alison', ROSTER)?.avec_pro_id).toBe('564702')
    expect(resolveUniqueAvecProfessional('Alisson', ROSTER)?.avec_pro_id).toBe('1005844')
  })

  it('prenome compartilhado Aline/Lucas/Walter fica ambíguo', () => {
    expect(resolveUniqueAvecProfessional('Aline', ROSTER)).toBeNull()
    expect(resolveUniqueAvecProfessional('Lucas', ROSTER)).toBeNull()
    expect(resolveUniqueAvecProfessional('Walter', ROSTER)).toBeNull()
  })

  it('nome completo continua único', () => {
    expect(resolveUniqueAvecProfessional('Aline Jabur', ROSTER)?.avec_pro_id).toBe('925164')
    expect(resolveUniqueAvecProfessional('Romeu Felipe', ROSTER)?.avec_pro_id).toBe('127335')
  })

  it('apelido único Romeu resolve para Romeu Felipe', () => {
    expect(resolveUniqueAvecProfessional('Romeu', ROSTER)?.avec_pro_id).toBe('127335')
  })
})

describe('resolveEmployeeAvecIdentity', () => {
  it('avec_pro_id corrige nome gravado errado', () => {
    expect(
      resolveEmployeeAvecIdentity(
        { professional_name: 'Alisson De Souza Oliveira', avec_pro_id: '564702' },
        ROSTER,
      ),
    ).toEqual({ name: 'Alison Alvarez', avecProId: '564702' })
  })

  it('sem id, nome ambíguo não inventa profissional', () => {
    expect(
      resolveEmployeeAvecIdentity({ professional_name: 'Lucas', avec_pro_id: null }, ROSTER),
    ).toEqual({ name: 'Lucas', avecProId: null })
  })
})

describe('avecNameBelongsToProfessional', () => {
  const alison = identityFromProfessionalName('Alison Alvarez', ROSTER)
  const alisson = identityFromProfessionalName('Alisson De Souza Oliveira', ROSTER)
  const aline = identityFromProfessionalName('Aline Jabur', ROSTER)

  it('carteira da Alison não puxa cliente da Alisson', () => {
    expect(avecNameBelongsToProfessional('Alison Alvarez', alison, ROSTER)).toBe(true)
    expect(avecNameBelongsToProfessional('Alison', alison, ROSTER)).toBe(true)
    expect(avecNameBelongsToProfessional('Alisson De Souza Oliveira', alison, ROSTER)).toBe(false)
    expect(avecNameBelongsToProfessional('Alisson', alison, ROSTER)).toBe(false)
  })

  it('carteira da Alisson não puxa apelido Alison', () => {
    expect(avecNameBelongsToProfessional('Alison', alisson, ROSTER)).toBe(false)
    expect(avecNameBelongsToProfessional('Alisson', alisson, ROSTER)).toBe(true)
  })

  it('apelido Aline ambíguo não entra na carteira da Aline Jabur', () => {
    expect(avecNameBelongsToProfessional('Aline Jabur', aline, ROSTER)).toBe(true)
    expect(avecNameBelongsToProfessional('Aline', aline, ROSTER)).toBe(false)
    expect(avecNameBelongsToProfessional('Aline Bispo Pereira', aline, ROSTER)).toBe(false)
  })

  it('lista Avec multi-profissional ainda reconhece o próprio', () => {
    const romeu = identityFromProfessionalName('Romeu Felipe', ROSTER)
    expect(avecNameBelongsToProfessional('DORA,ROMEU FELIPE', romeu, ROSTER)).toBe(true)
    expect(avecNameBelongsToProfessional('ALINE,ALINE JABUR', aline, ROSTER)).toBe(true)
  })
})
