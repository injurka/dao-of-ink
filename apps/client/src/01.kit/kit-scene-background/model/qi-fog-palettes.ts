export type RgbTuple = readonly [number, number, number]

export interface QiFogPalette {
  /** Height from the bottom, slope and width of the moving mist. */
  flow: readonly [number, number, number]
  deep: RgbTuple
  dark: RgbTuple
  mid: RgbTuple
  highlight: RgbTuple
}

export const QI_FOG_PALETTES = {
  azure: {
    flow: [0.42, 0.22, 0.19],
    deep: [0.0, 0.008, 0.025],
    dark: [0.012, 0.055, 0.16],
    mid: [0.04, 0.22, 0.54],
    highlight: [0.49, 0.84, 0.98],
  },
  cinnabar: {
    flow: [0.52, -0.22, 0.24],
    deep: [0.022, 0.006, 0.002],
    dark: [0.14, 0.032, 0.012],
    mid: [0.48, 0.11, 0.035],
    highlight: [1.0, 0.62, 0.22],
  },
  sage: {
    flow: [0.28, 0, 0.095],
    deep: [0.035, 0.055, 0.042],
    dark: [0.13, 0.18, 0.145],
    mid: [0.34, 0.41, 0.34],
    highlight: [0.8, 0.86, 0.68],
  },
} as const satisfies Record<string, QiFogPalette>
