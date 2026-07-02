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
  it('licenses criticism and admitting uncertainty in system', () => {
    const { system } = buildPersonaPrompt(persona, survey)
    expect(system).toContain('비판')   // 비판적 의견 환영
    expect(system).toMatch(/모르/)      // 모르면 모른다
    // 형식 안전장치: 모름이 closed 형식을 깨 응답 전체가 폐기되는 것을 막는 경고
    expect(system).toContain('폐기')
  })
  it('counters social-desirability / conformity bias in system', () => {
    const { system } = buildPersonaPrompt(persona, survey)
    // "다들 똑같이 높은 점수"라는 순응을 명시적으로 반박
    expect(system).toContain('똑같이 높은 점수')
    expect(system).toContain('좋게 보이려고')
  })
  it('permits "잘 모르겠다" in the open answer format', () => {
    const { user } = buildPersonaPrompt(persona, survey)
    expect(user).toContain('잘 모르겠다') // q3(open) 형식 안내에 노출
  })
})
