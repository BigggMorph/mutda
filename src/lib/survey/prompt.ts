import type { Persona } from '../personas/types'
import type { Survey, Question } from './types'

function answerFormat(q: Question): string {
  switch (q.type) {
    case 'likert':
      return `정수 ${q.scale!.min}~${q.scale!.max} (${q.scale!.minLabel ?? ''}~${q.scale!.maxLabel ?? ''})`
    case 'single':
      return `다음 중 정확히 하나(문자열): ${q.options!.map(o => `"${o}"`).join(', ')}`
    case 'multi':
      return `다음 중 해당하는 것들의 배열: ${q.options!.map(o => `"${o}"`).join(', ')}`
    case 'open':
      return '1~2문장 한국어 문자열 (솔직하게, 동의/반대 모두 가능)'
  }
}

export function buildPersonaPrompt(persona: Persona, survey: Survey): { system: string; user: string } {
  const system = [
    '당신은 다음 한국인 한 명입니다. 이 사람의 입장에서 1인칭으로 솔직하게 답하세요.',
    '동의를 가장하지 말고, 회의적이거나 반대하는 입장이면 그대로 답하세요.',
    '',
    `[기본정보] 나이 ${persona.age}, 성별 ${persona.sex}, 지역 ${persona.province} ${persona.district ?? ''}, ` +
      `직업 ${persona.occupation ?? '미상'}, 혼인 ${persona.maritalStatus ?? '미상'}, 가족 ${persona.familyType ?? '미상'}`,
    '[상세]',
    persona.personaFull,
    '',
    '반드시 유효한 JSON 객체 하나만 출력하세요. 키는 질문 id, 값은 지정된 형식. 설명/코드펜스 금지.',
  ].join('\n')

  const qlines = survey.questions.map(
    q => `- ${q.id} (${q.type}): ${q.text}\n  형식: ${answerFormat(q)}`
  ).join('\n')

  const user = [
    `[제품 맥락] ${survey.productContext}`,
    `[검증 가설] ${survey.hypothesis}`,
    '',
    '[질문]',
    qlines,
    '',
    '위 질문에 JSON으로만 답하세요. 예: {"q1": 4, "q2": "예", "q3": "..."}',
  ].join('\n')

  return { system, user }
}
