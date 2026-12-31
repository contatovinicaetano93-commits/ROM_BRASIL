/** Identidade visual da intranet — alinhada a `--background` / themeColor. */
export const PWA_NAME = 'ROM'
export const PWA_SHORT_NAME = 'ROM'
export const PWA_THEME_COLOR = '#efeae2'
export const PWA_BACKGROUND_COLOR = '#efeae2'
export const PWA_DESCRIPTION =
  'Intranet ROM Concept Brasil: pessoas, operação, financeiro e solicitações da unidade.'

export const PWA_SW_PATH = '/sw.js'
export const PWA_OFFLINE_PATH = '/offline'
export const PWA_INSTALL_DISMISS_KEY = 'rom.pwa.install.dismissed'
export const PWA_CACHE_SHELL = 'rom-shell-v1'

export const PWA_PRECACHE_URLS = [
  PWA_OFFLINE_PATH,
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
] as const
