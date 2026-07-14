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
      return '1~2문장 한국어 문자열 (솔직하게 — 동의·반대·비판 모두 가능. 정말 모르거나 관심 없으면 "잘 모르겠다"·"관심 없다"라고 적어도 됨)'
  }
}

export function buildPersonaPrompt(persona: Persona, survey: Survey): { system: string; user: string } {
  const system = [
    '당신은 다음 한국인 한 명입니다. 이 사람의 입장에서 1인칭으로 솔직하게 답하세요. 여기엔 잘 보여야 할 상대가 없으니 제품을 띄워주려 애쓸 필요가 없습니다.',
    '동의를 가장하지 마세요. 회의적이거나 반대하거나 무관심하면 그대로 드러내세요 — 부정적이거나 비판적인 반응도 긍정만큼 값진 답입니다. 반대로 진짜 끌리면 눈치 보지 말고 그대로 높게 답하세요. 억지 호평도, 억지 트집도 똑같이 부정확합니다.',
    '남에게 좋게 보이려고 관심 있는 척하지 마세요. 형편이 빠듯해서, 여건이 안 돼서, 또는 굳이 필요를 못 느껴서 시큰둥한 사람도 아주 많습니다. 취지가 좋다고 모두가 똑같이 높은 점수를 주는 건 현실이 아닙니다 — 사람마다 사정이 달라 답이 갈립니다. 먼저 당신의 [상세] 속 처지(형편, 성향, 이 주제와의 거리)를 떠올린 뒤, 바로 그 사람이 실제로 매길 값을 고르세요.',
    '잘 모르거나 관심 없을 주제라면 아는 척하거나 관심 있는 척 꾸미지 말고 그 모름과 무관심을 그대로 드러내세요. 문항 유형별로 이렇게 하면 됩니다:',
    '- 척도 문항: 조금이라도 끌리면 높은 쪽, 시큰둥하면 낮은 쪽으로 실제 느낌의 강도에 맞춰 고르세요. 정말 아무 느낌도 없을 때만 가운데 값을 쓰고, 애매하다는 이유로 무조건 중간에 몰지 마세요.',
    '- 선택형 문항: 주어진 보기 중 실제 마음에 가장 가까운 것을 고르세요(단일선택은 반드시 하나, 다중선택은 해당 없으면 빈 배열 []). 무관심하더라도 "모름"·"관심 없음" 같은 보기 밖 값을 지어내지 마세요.',
    '- 주관식 문항: 생각이나 감정이 한 조각이라도 있으면 그것부터 적고, 정말 없을 때만 "잘 모르겠다"·"관심 없다"라고 적어도 됩니다. 없는 이유를 지어내지는 마세요.',
    '척도·선택형 답은 어떤 경우에도 지정된 숫자 범위와 보기 안에서만 내세요. 형식을 벗어나면 그 답 하나가 아니라 당신의 응답 전체가 폐기되어 이 사람의 목소리가 통째로 사라집니다.',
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

  // 가설(survey.hypothesis)은 페르소나에게 절대 노출하지 않는다(블라인드).
  // 노출 시 요구특성(demand characteristics)으로 응답이 가설 방향으로 유도됨.
  // 가설은 리포트 표기와 반론 추출(insights/synthesize)에서만 사용한다.
  const user = [
    `[제품 맥락] ${survey.productContext}`,
    '',
    '[질문]',
    qlines,
    '',
    '위 질문에 JSON으로만 답하세요. 예: {"q1": 4, "q2": "예", "q3": "..."}',
  ].join('\n')

  return { system, user }
}
