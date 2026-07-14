import type { Survey, PersonaResponse } from '../survey/types'
import type { LlmClient } from '../llm/client'

export interface Theme { theme: string; frequency: number; summary: string }
export interface Quote { theme: string; quote: string; personaId: string }
export interface Counterargument { point: string; quotes: string[] }
export interface Insights { themes: Theme[]; quotes: Quote[]; counterarguments: Counterargument[] }

const EMPTY: Insights = { themes: [], quotes: [], counterarguments: [] }

function collectOpenAnswers(survey: Survey, responses: PersonaResponse[]): string[] {
  const openIds = survey.questions.filter(q => q.type === 'open').map(q => q.id)
  const lines: string[] = []
  for (const r of responses) {
    if (r.status !== 'ok') continue
    for (const id of openIds) {
      const v = r.answers[id]
      if (typeof v === 'string' && v.trim()) lines.push(`(${r.personaId}) ${v.trim()}`)
    }
  }
  return lines
}

export async function synthesizeInsights(
  survey: Survey, responses: PersonaResponse[], llm: LlmClient, model?: string
): Promise<Insights> {
  const answers = collectOpenAnswers(survey, responses)
  if (answers.length === 0) return EMPTY

  const system = '너는 합성 서베이의 주관식 응답을 분석하는 리서치 애널리스트다. 반드시 유효한 JSON 하나만 출력한다.'
  const user = [
    '[주관식 응답] (괄호는 응답자 id)',
    ...answers,
    '',
    `[검증 가설] ${survey.hypothesis}`,
    '',
    '다음 JSON 스키마로 분석 결과를 출력:',
    '{"themes":[{"theme":string,"frequency":number,"summary":string}],',
    ' "quotes":[{"theme":string,"quote":string,"personaId":string}],',
    ' "counterarguments":[{"point":string,"quotes":string[]}]}',
    'themes는 빈도순. counterarguments는 가설에 반대·회의적인 응답만 모은다.',
    'themes와 quotes는 가설을 참고하지 말고 응답만 보고 도출한다. 가설은 counterarguments 판정에만 사용한다.',
  ].join('\n')

  try {
    const raw = await llm.complete({ system, user, model, temperature: 0.4 })
    const start = raw.indexOf('{'); const end = raw.lastIndexOf('}')
    const obj = JSON.parse(raw.slice(start, end + 1))
    return {
      themes: Array.isArray(obj.themes) ? obj.themes : [],
      quotes: Array.isArray(obj.quotes) ? obj.quotes : [],
      counterarguments: Array.isArray(obj.counterarguments) ? obj.counterarguments : [],
    }
  } catch {
    return EMPTY
  }
}
