import { strokeData } from '@dao-of-ink/data'

/** Знаки с эталонными штрихами: только их можно писать в Каллиграфии, остальные не ждут повторения. */
export const writableCharacterIds: readonly string[] = strokeData.map(item => item.id)
