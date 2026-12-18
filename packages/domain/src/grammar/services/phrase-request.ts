import type { CustomerPhraseRequestData, LexemeData } from '@dao-of-ink/data'
import type { SpellFormulaDefinition, SpellFormulaSlot } from '../entities/amulet'
import type { SentenceParse } from '../entities/grammar'
import { findFormulaPhrases } from './phrase-guide'

/**
 * Смысловой запрос относится к значимым словам, а не к служебным знакам
 * конструкции: иначе 果 из 如果 или 所 из 所以 удовлетворяли бы заказ
 * о фруктах или месте. Пустой список ролей означает любую роль фразы.
 */
function slotMatches(request: CustomerPhraseRequestData, slot: SpellFormulaSlot, lexeme?: LexemeData | null): boolean {
  return Boolean(lexeme
    && !slot.fixedForm
    && (!request.roles?.length || request.roles.includes(slot.role))
    && (!request.sem || request.sem.some(sem => lexeme.sem.includes(sem))))
}

export function matchesPhraseRequest(request: CustomerPhraseRequestData, parse: SentenceParse): boolean {
  return parse.valid && parse.fills.filter(fill => slotMatches(request, fill.slot, fill.lexeme)).length >= (request.minWords ?? 1)
}

export function canBuildRequestedPhrase(request: CustomerPhraseRequestData, formula: SpellFormulaDefinition, knownCharacterIds: readonly string[]): boolean {
  return findFormulaPhrases(formula, {
    knownCharacterIds,
    limit: 1,
    matchesSlot: (slot, lexeme) => slotMatches(request, slot, lexeme),
    minMatches: request.minWords ?? 1,
  }).length > 0
}
