import { describe, it, expect } from 'vitest'
import { buildPersonaPrompt } from './prompt'
import type { Persona } from '../personas/types'
import type { Survey } from './types'

const persona: Persona = {
  id: 'p1', age: 58, sex: 'F', province: '부산광역시', district: '해운대구',
  occupation: '자영업', maritalStatus: '기혼', familyType: '부부+자녀',
  personaConcise: '부산의 58세 자영업자', personaFull: '서술 본문 …',
}
const survey: Survey = {
  title: '자서전 수요', hypothesis: '부모 자서전에 선결제 의향이 있다',
  productContext: '이어는 시니어 자서전 서비스다',
  questions: [
    { id: 'q1', type: 'likert', text: '관심도는?', scale: { min: 1, max: 5, minLabel: '전혀', maxLabel: '매우' } },
    { id: 'q2', type: 'single', text: '가격 수용?', options: ['예', '아니오'] },
    { id: 'q3', type: 'open', text: '이유는?' },
  ],
}

describe('buildPersonaPrompt', () => {
  it('embeds persona description and demographics in system', () => {
    const { system } = buildPersonaPrompt(persona, survey)
    expect(system).toContain('서술 본문')
    expect(system).toContain('58')
    expect(system).toMatch(/JSON/i)
  })
  it('lists every question id and its answer format in user', () => {
    const { user } = buildPersonaPrompt(persona, survey)
    expect(user).toContain('q1'); expect(user).toContain('q2'); expect(user).toContain('q3')
    expect(user).toContain('1') // likert 범위
    expect(user).toContain('예') // single 옵션
    expect(user).toContain(survey.hypothesis)
  })
})
