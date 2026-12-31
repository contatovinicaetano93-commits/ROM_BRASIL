import { describe, expect, it } from 'vitest'
import {
  JORNAL_EDITORIAS,
  jornalEditoriaLabel,
  parseJornalEditoria,
  parseJornalVisibility,
} from '@/lib/jornal/editorias'

describe('jornal editorias', () => {
  it('cobre os tipos recorrentes do grupo de comunicados', () => {
    expect(JORNAL_EDITORIAS).toEqual([
      'comunicados',
      'aniversarios',
      'boas-vindas',
      'elogios',
      'campanhas',
      'parcerias',
      'drink-do-dia',
      'operacional',
    ])
    expect(jornalEditoriaLabel('drink-do-dia')).toBe('Drink do Dia')
    expect(jornalEditoriaLabel('elogios')).toBe('Elogios de clientes')
  })

  it('cai em comunicados / interno quando o valor é inválido', () => {
    expect(parseJornalEditoria('festa')).toBe('comunicados')
    expect(parseJornalVisibility('aberto')).toBe('interno')
    expect(parseJornalVisibility('publico')).toBe('publico')
  })
})
