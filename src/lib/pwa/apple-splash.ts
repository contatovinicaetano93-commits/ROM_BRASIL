export type AppleSplashScreen = {
  url: string
  media: string
}

/** Splash iOS — gerados por `scripts/generate-pwa-icons.py`. */
export const APPLE_SPLASH_SCREENS: AppleSplashScreen[] = [
  splash(640, 1136, 320, 568, 2),
  splash(750, 1334, 375, 667, 2),
  splash(1242, 2208, 414, 736, 3),
  splash(1125, 2436, 375, 812, 3),
  splash(828, 1792, 414, 896, 2),
  splash(1242, 2688, 414, 896, 3),
  splash(1170, 2532, 390, 844, 3),
  splash(1284, 2778, 428, 926, 3),
  splash(1179, 2556, 393, 852, 3),
  splash(1290, 2796, 430, 932, 3),
  splash(1536, 2048, 768, 1024, 2),
  splash(1620, 2160, 810, 1080, 2),
  splash(1668, 2388, 834, 1194, 2),
  splash(2048, 2732, 1024, 1366, 2),
]

function splash(
  pixelWidth: number,
  pixelHeight: number,
  cssWidth: number,
  cssHeight: number,
  dpr: number,
): AppleSplashScreen {
  return {
    url: `/splash/apple-splash-${pixelWidth}x${pixelHeight}.png`,
    media: `(device-width: ${cssWidth}px) and (device-height: ${cssHeight}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)`,
  }
}
