export type InstallPlatform = 'standalone' | 'ios' | 'android' | 'desktop' | 'unknown'

export function isStandaloneDisplay(input: {
  displayModeStandalone: boolean
  navigatorStandalone?: boolean
}): boolean {
  return input.displayModeStandalone || input.navigatorStandalone === true
}

export function isIosUserAgent(userAgent: string, platform?: string, maxTouchPoints?: number): boolean {
  const ua = userAgent || ''
  if (/iPad|iPhone|iPod/.test(ua)) return true
  // iPadOS 13+ se apresenta como Macintosh.
  return platform === 'MacIntel' && (maxTouchPoints ?? 0) > 1
}

export function isAndroidUserAgent(userAgent: string): boolean {
  return /Android/i.test(userAgent)
}

export function detectInstallPlatform(input: {
  userAgent: string
  platform?: string
  maxTouchPoints?: number
  displayModeStandalone: boolean
  navigatorStandalone?: boolean
}): InstallPlatform {
  if (isStandaloneDisplay(input)) return 'standalone'
  if (isIosUserAgent(input.userAgent, input.platform, input.maxTouchPoints)) return 'ios'
  if (isAndroidUserAgent(input.userAgent)) return 'android'
  if (input.userAgent) return 'desktop'
  return 'unknown'
}

export function shouldShowInstallPrompt(input: {
  platform: InstallPlatform
  dismissed: boolean
  canNativePrompt: boolean
}): boolean {
  if (input.dismissed) return false
  if (input.platform === 'standalone') return false
  if (input.platform === 'ios') return true
  if (input.platform === 'android' || input.platform === 'desktop') return input.canNativePrompt
  return false
}
