import type { Question, PersonaResponse } from '../survey/types'
import { isChoiceQuestion } from '../survey/types'

export function computeDistribution(
  questions: Question[], responses: PersonaResponse[]
): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {}
  for (const q of questions) {
    if (!isChoiceQuestion(q)) continue
    const counts: Record<string, number> = {}
    for (const r of responses) {
      if (r.status !== 'ok') continue
      const v = r.answers[q.id]
      if (v === undefined) continue
      const keys = Array.isArray(v) ? v.map(String) : [String(v)]
      for (const k of keys) counts[k] = (counts[k] ?? 0) + 1
    }
    out[q.id] = counts
  }
  return out
}
