import type { ScreenName } from '../../stores/ui.store'

type Weather = 'rain' | 'snow' | undefined
type Accent = 'swallow' | 'drop' | 'bronze' | 'temple' | 'bamboo' | 'cricket'
export type Texture = 'rain' | 'coals' | 'brook'

export interface SceneScore {
  label: string
  wind: number
  warmth: number
  texture?: Texture
  accent: Accent
  melody: readonly number[]
}

const courtyard = {
  label: 'Ветер в саду · ласточки',
  wind: 320,
  warmth: 0.21,
  accent: 'swallow',
  melody: [62, 69, 71, 76, 74, 69, 66, 62],
} as const

const rain = {
  ...courtyard,
  label: 'Дождь по черепице · капли',
  texture: 'rain',
  wind: 480,
  warmth: 0.13,
  accent: 'drop',
} as const

export const scores = {
  shop: courtyard,
  rain,
  snow: {
    ...courtyard,
    label: 'Зимний ветер · бамбук',
    wind: 190,
    warmth: 0.32,
    accent: 'bamboo',
  },
  dusk: { ...courtyard, label: 'Вечерний сад · сверчки', wind: 240, accent: 'cricket' },
  drizzle: { ...rain, label: 'Дождь в сумерках · сверчки', accent: 'cricket' },
  writing: {
    label: 'Бамбуковая роща · капли воды',
    wind: 650,
    warmth: 0.1,
    accent: 'drop',
    melody: [59, 66, 69, 66, 62, 59, 57, 54],
  },
  amulet: {
    label: 'Тлеющие угли · звон бронзы',
    wind: 180,
    warmth: 0.26,
    texture: 'coals',
    accent: 'bronze',
    melody: [50, 57, 62, 64, 66, 64, 57, 54],
  },
  scroll: {
    label: 'Горный ручей · храмовый колокол',
    wind: 330,
    warmth: 0.16,
    texture: 'brook',
    accent: 'temple',
    melody: [69, 76, 78, 81, 76, 74, 71, 69],
  },
  book: {
    label: 'Тихий очаг · бамбуковая подвеска',
    wind: 260,
    warmth: 0.11,
    texture: 'coals',
    accent: 'bamboo',
    melody: [54, 57, 62, 66, 64, 62, 57, 50],
  },
} as const satisfies Record<string, SceneScore>

export type SoundScene = keyof typeof scores

export function soundScene(screen: ScreenName, weather: Weather, evening: boolean): SoundScene {
  if (screen !== 'shop')
    return screen

  if (weather === 'snow')
    return 'snow'

  if (weather === 'rain')
    return evening ? 'drizzle' : 'rain'

  return evening ? 'dusk' : 'shop'
}
