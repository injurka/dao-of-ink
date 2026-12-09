import { hskCurriculum } from '@dao-of-ink/data'
import { formatHskLevel } from '@dao-of-ink/domain'

export const hskLevelOptions = hskCurriculum.map(({ level }) => ({
  value: String(level),
  label: formatHskLevel(level),
}))

export const extraSignsOption = { value: 'extra', label: 'Дополнительные знаки' }
