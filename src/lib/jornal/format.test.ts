import { describe, expect, it } from 'vitest'
import { formatInstagramCaption, formatWhatsAppArticle } from '@/lib/jornal/format'

const base = {
  title: 'Nova Head de RH',
  body: 'Prezada equipe, apresentamos Carol Zanetti.',
  excerpt: 'Carol Zanetti assume o RH do ROM Concept.',
  editoria: 'boas-vindas' as const,
  author_name: 'Gestão ROM Concept',
  visibility: 'publico' as const,
}

describe('formatWhatsAppArticle', () => {
  it('usa negrito no título e fecha com a assinatura da casa', () => {
    const text = formatWhatsAppArticle(base)
    expect(text.startsWith('*Nova Head de RH*')).toBe(true)
    expect(text).toContain('Prezada equipe, apresentamos Carol Zanetti.')
    expect(text).toContain('Gestão ROM Concept')
    expect(text).toContain('_Você deseja, o ROM transforma._')
  })

  it('não duplica a tagline se o corpo já a tiver', () => {
    const text = formatWhatsAppArticle({
      ...base,
      body: 'Texto.\n\nVocê deseja, o ROM transforma.',
    })
    expect(text.match(/Você deseja, o ROM transforma\./g)?.length).toBe(1)
  })
})

describe('formatInstagramCaption', () => {
  it('só gera legenda para matéria pública', () => {
    expect(formatInstagramCaption({ ...base, visibility: 'interno' })).toBeNull()
    const caption = formatInstagramCaption(base)
    expect(caption).toContain('Nova Head de RH')
    expect(caption).toContain('Carol Zanetti assume o RH do ROM Concept.')
    expect(caption).toContain('#ROMConcept')
  })
})
