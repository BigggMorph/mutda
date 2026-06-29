import { describe, it, expect } from 'vitest'
import { buildSurveyPayload } from './SurveyBuilder'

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
