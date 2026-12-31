import { describe, expect, it } from 'vitest'
import {
  detectInstallPlatform,
  isIosUserAgent,
  shouldShowInstallPrompt,
} from './install'

describe('detectInstallPlatform', () => {
  it('marca standalone quando o app já está na tela inicial', () => {
    expect(
      detectInstallPlatform({
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
        displayModeStandalone: true,
      }),
    ).toBe('standalone')
  })

  it('reconhece iPhone e iPadOS disfarçado de Mac', () => {
    expect(isIosUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe(true)
    expect(isIosUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 5)).toBe(true)
    expect(isIosUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 0)).toBe(false)
  })

  it('não oferece prompt nativo no Android sem beforeinstallprompt', () => {
    expect(
      shouldShowInstallPrompt({
        platform: 'android',
        dismissed: false,
        canNativePrompt: false,
      }),
    ).toBe(false)
  })

  it('respeita dispensa e não insiste', () => {
    expect(
      shouldShowInstallPrompt({
        platform: 'ios',
        dismissed: true,
        canNativePrompt: false,
      }),
    ).toBe(false)
  })

  it('mostra instrução no iOS Safari', () => {
    expect(
      shouldShowInstallPrompt({
        platform: 'ios',
        dismissed: false,
        canNativePrompt: false,
      }),
    ).toBe(true)
  })
})
