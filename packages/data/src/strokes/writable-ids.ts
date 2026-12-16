import strokeCharacters from './stroke-characters.json'

/** ID знаков с эталонными штрихами (порядок совпадает с каталогом strokeData). */
export const writableCharacterIds: readonly string[] = (strokeCharacters as [string, string][]).map(([id]) => id)
