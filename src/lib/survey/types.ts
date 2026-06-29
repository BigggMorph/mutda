export type QuestionType = 'likert' | 'single' | 'multi' | 'open'

export interface Question {
  id: string
  type: QuestionType
  text: string
  options?: string[]                                  // single | multi
  scale?: { min: number; max: number; minLabel?: string; maxLabel?: string } // likert
}

export interface Survey {
  title: string
  hypothesis: string
  productContext: string
  questions: Question[]
}

export type Answer = number | string | string[]       // likert | single/open | multi

export interface PersonaResponse {
  personaId: string
  answers: Record<string, Answer>
  rawText: string
  status: 'ok' | 'failed'
}

export function isChoiceQuestion(q: Question): boolean {
  return q.type === 'likert' || q.type === 'single' || q.type === 'multi'
}
