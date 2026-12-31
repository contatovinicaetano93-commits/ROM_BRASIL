import { describe, expect, it } from 'vitest'
import manifest from './manifest'

describe('manifest PWA', () => {
  it('é instalável: nome ROM, standalone e ícones 192/512', () => {
    const data = manifest()
    expect(data.name).toBe('ROM')
    expect(data.short_name).toBe('ROM')
    expect(data.display).toBe('standalone')
    expect(data.start_url).toBe('/')
    expect(data.theme_color).toBe('#efeae2')
    expect(data.background_color).toBe('#efeae2')
    const sizes = (data.icons ?? []).map((icon) => icon.sizes)
    expect(sizes).toContain('192x192')
    expect(sizes).toContain('512x512')
    expect((data.icons ?? []).some((icon) => icon.purpose === 'maskable')).toBe(true)
  })
})
