import type { Question, Answer } from './types'

function stripFences(raw: string): string {
  const m = raw.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const body = m ? m[1] : raw
  const start = body.indexOf('{'); const end = body.lastIndexOf('}')
  return start >= 0 && end > start ? body.slice(start, end + 1) : body
}

export function parsePersonaResponse(
  raw: string, questions: Question[]
): { answers: Record<string, Answer>; valid: boolean; errors: string[] } {
  const errors: string[] = []
  let obj: Record<string, unknown>
  try {
    obj = JSON.parse(stripFences(raw))
  } catch {
    return { answers: {}, valid: false, errors: ['JSON 파싱 실패'] }
  }
  const answers: Record<string, Answer> = {}
  for (const q of questions) {
    const v = obj[q.id]
    if (v === undefined || v === null) { errors.push(`${q.id}: 누락`); continue }
    if (q.type === 'likert') {
      const n = Number(v)
      if (!Number.isInteger(n) || n < q.scale!.min || n > q.scale!.max) { errors.push(`${q.id}: 범위 밖`); continue }
      answers[q.id] = n
    } else if (q.type === 'single') {
      if (typeof v !== 'string' || !q.options!.includes(v)) { errors.push(`${q.id}: 옵션 외`); continue }
      answers[q.id] = v
    } else if (q.type === 'multi') {
      if (!Array.isArray(v) || v.some(x => !q.options!.includes(x))) { errors.push(`${q.id}: 옵션 외`); continue }
      answers[q.id] = v as string[]
    } else { // open
      if (typeof v !== 'string') { errors.push(`${q.id}: 문자열 아님`); continue }
      answers[q.id] = v
    }
  }
  return { answers, valid: errors.length === 0, errors }
}
