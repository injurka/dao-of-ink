import { allCharacters } from '@dao-of-ink/data'
import { validateAmuletLayout } from '@dao-of-ink/domain'

const cases: [string[], string | null][] = [
  [['R-shui', 'R-ai', 'R-cha'], 'F-svo'],
  [['R-shan', 'R-he', 'R-cha'], 'F-svo'],
  [['R-wo', 'R-he', 'R-shu'], 'F-svo'],
  [['R-wo', 'R-ai', 'R-cha'], 'F-svo'],
  [['R-wo', 'R-he', 'R-cha'], null],
]
for (const [ids, f] of cases) {
  const r = validateAmuletLayout(ids, f, allCharacters, undefined)
  console.log(JSON.stringify({ ids, formula: f, valid: r.valid, text: r.text, pinyin: r.pinyin, translation: r.translation, matched: r.matchedFormula?.id ?? null, feedback: r.sageFeedback }))
}
