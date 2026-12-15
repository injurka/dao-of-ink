import { describe, expect, it } from 'bun:test'
import {
  formatStrokeCount,
  getCharacterIdByGlyph,
  parsePinyinTones,
  resolvePopoverCharacterInfo,
} from './character-popover-data'

describe('character-popover-data', () => {
  it('formats Russian stroke count declensions accurately', () => {
    expect(formatStrokeCount(1)).toBe('1 черта')
    expect(formatStrokeCount(2)).toBe('2 черты')
    expect(formatStrokeCount(4)).toBe('4 черты')
    expect(formatStrokeCount(5)).toBe('5 черт')
    expect(formatStrokeCount(11)).toBe('11 черт')
    expect(formatStrokeCount(14)).toBe('14 черт')
    expect(formatStrokeCount(21)).toBe('21 черта')
    expect(formatStrokeCount(23)).toBe('23 черты')
  })

  it('parses numbered pinyin into Chao tone readings including polyphonic entries', () => {
    expect(parsePinyinTones('hao3')).toEqual([
      expect.objectContaining({
        syllable: 'hǎo',
        tone: 3,
        values: '214',
      }),
    ])

    const polyphonic = parsePinyinTones('hao3 / hao4')
    expect(polyphonic).toHaveLength(2)
    expect(polyphonic[0]).toMatchObject({ syllable: 'hǎo', tone: 3 })
    expect(polyphonic[1]).toMatchObject({ syllable: 'hào', tone: 4 })

    expect(parsePinyinTones('ma5')).toEqual([
      expect.objectContaining({
        syllable: 'ma',
        tone: 5,
        path: '',
      }),
    ])
  })

  it('returns full translation, tones, and component keys for an unlocked composite character', () => {
    const haoId = getCharacterIdByGlyph('好')
    const ziId = getCharacterIdByGlyph('子')
    expect(haoId).toBeDefined()
    expect(ziId).toBeDefined()

    const info = resolvePopoverCharacterInfo({
      characterId: haoId!,
      unlockedCharacters: [haoId!, ziId!],
      isCampaignComplete: false,
      canStudyScroll: false,
    })

    expect(info).not.toBeNull()
    expect(info?.isVisible).toBe(true)
    expect(info?.formattedPinyin).toBe('hǎo')
    expect(info?.tones[0]?.tone).toBe(3)
    expect(info?.keys.map(key => key.glyph)).toEqual(['女', '子'])
    expect(info?.keys.find(key => key.glyph === '子')?.isUnlocked).toBe(true)
    expect(info?.keys.find(key => key.glyph === '女')?.isUnlocked).toBe(false)
  })

  it('hides translation, pinyin, and tones for locked characters while keeping scroll keys', () => {
    const haoId = getCharacterIdByGlyph('好')
    const ziId = getCharacterIdByGlyph('子')
    expect(haoId).toBeDefined()
    expect(ziId).toBeDefined()

    const info = resolvePopoverCharacterInfo({
      characterId: haoId!,
      unlockedCharacters: [ziId!],
      isCampaignComplete: false,
      canStudyScroll: false,
    })

    expect(info).not.toBeNull()
    expect(info?.isVisible).toBe(false)
    expect(info?.formattedPinyin).toBe('')
    expect(info?.tones).toEqual([])
    expect(info?.keys.map(key => key.glyph)).toEqual(['女', '子'])
  })
})
