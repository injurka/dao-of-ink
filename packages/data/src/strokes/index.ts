import type { CharacterStrokesData } from '../types'
import { buildStrokeData } from './stroke-catalog'

export { writableCharacterIds } from './writable-ids'

export const strokeData: CharacterStrokesData[] = /* #__PURE__ */ buildStrokeData()
