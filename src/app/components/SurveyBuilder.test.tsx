import { describe, it, expect } from 'vitest'
import { buildSurveyPayload, clampInt, summarize, type BuilderState } from './SurveyBuilder'

describe('buildSurveyPayload', () => {
  it('assigns stable ids and drops empty questions', () => {
    const payload = buildSurveyPayload({
      title: '자서전', hypothesis: 'h', productContext: 'c',
      ageMin: 50, ageMax: 69, sex: 'F', provinces: ['서울특별시'], personaCount: 50, modelKey: 'default',
      questions: [
        { type: 'likert', text: '관심도', options: '', },
        { type: 'single', text: '구매?', options: '예\n아니오' },
        { type: 'open', text: '' }, // 빈 문항 → 제외
      ],
    })
    expect(payload.survey.questions).toHaveLength(2)
    expect(payload.survey.questions[0].id).toBe('q1')
    expect(payload.survey.questions[1].options).toEqual(['예', '아니오'])
    expect(payload.filter).toEqual({ ageMin: 50, ageMax: 69, sex: 'F', provinces: ['서울특별시'] })
    expect(payload.personaCount).toBe(50)
  })
})

describe('clampInt', () => {
  it('clamps, rounds, and falls back to lo on NaN', () => {
    expect(clampInt(5, 19, 79)).toBe(19)
    expect(clampInt(250, 1, 200)).toBe(200)
    expect(clampInt(40.6, 19, 79)).toBe(41)
    expect(clampInt(NaN, 1, 200)).toBe(1)
  })
})

describe('summarize', () => {
  const base: BuilderState = {
    title: '', hypothesis: '', productContext: '', personaCount: 50, modelKey: 'default',
    questions: [{ type: 'likert', text: '관심도' }, { type: 'open', text: '' }],
  }
  it('builds a sentence with age/sex/count and excludes empty questions', () => {
    const { text, ageError } = summarize({ ...base, ageMin: 60, ageMax: 79, sex: '' })
    expect(ageError).toBe(false)
    expect(text).toContain('60~79세')
    expect(text).toContain('남녀')   // 전체 → 남녀
    expect(text).toContain('50명')
    expect(text).toContain('1개')    // 빈 문항 제외
  })
  it('flags age error when min > max', () => {
    expect(summarize({ ...base, ageMin: 70, ageMax: 40 }).ageError).toBe(true)
  })
  it('uses 전 연령 for the full 19~79 range', () => {
    expect(summarize({ ...base, ageMin: 19, ageMax: 79 }).text).toContain('전 연령')
  })
})
