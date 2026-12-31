export const JORNAL_EDITORIAS = [
  'comunicados',
  'aniversarios',
  'boas-vindas',
  'elogios',
  'campanhas',
  'parcerias',
  'drink-do-dia',
  'operacional',
] as const

export type JornalEditoria = (typeof JORNAL_EDITORIAS)[number]

export const JORNAL_VISIBILITIES = ['interno', 'publico'] as const
export type JornalVisibility = (typeof JORNAL_VISIBILITIES)[number]

export const JORNAL_TAGLINE = 'Você deseja, o ROM transforma.'

const EDITORIA_LABELS: Record<JornalEditoria, string> = {
  comunicados: 'Comunicados da gestão',
  aniversarios: 'Aniversários',
  'boas-vindas': 'Boas-vindas',
  elogios: 'Elogios de clientes',
  campanhas: 'Campanhas e eventos',
  parcerias: 'Parcerias',
  'drink-do-dia': 'Drink do Dia',
  operacional: 'Avisos operacionais',
}

export function isJornalEditoria(value: unknown): value is JornalEditoria {
  return typeof value === 'string' && (JORNAL_EDITORIAS as readonly string[]).includes(value)
}

export function parseJornalEditoria(value: unknown): JornalEditoria {
  return isJornalEditoria(value) ? value : 'comunicados'
}

export function jornalEditoriaLabel(editoria: JornalEditoria): string {
  switch (editoria) {
    case 'comunicados':
    case 'aniversarios':
    case 'boas-vindas':
    case 'elogios':
    case 'campanhas':
    case 'parcerias':
    case 'drink-do-dia':
    case 'operacional':
      return EDITORIA_LABELS[editoria]
    default: {
      const _never: never = editoria
      return _never
    }
  }
}

export function isJornalVisibility(value: unknown): value is JornalVisibility {
  return value === 'interno' || value === 'publico'
}

export function parseJornalVisibility(value: unknown): JornalVisibility {
  return isJornalVisibility(value) ? value : 'interno'
}

export function jornalVisibilityLabel(visibility: JornalVisibility): string {
  switch (visibility) {
    case 'interno':
      return 'Interno'
    case 'publico':
      return 'Público'
    default: {
      const _never: never = visibility
      return _never
    }
  }
}
