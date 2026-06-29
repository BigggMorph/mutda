import type { Persona } from '../personas/types'
import type { Survey, PersonaResponse } from '../survey/types'
import type { LlmClient } from '../llm/client'
import { buildPersonaPrompt } from '../survey/prompt'
import { parsePersonaResponse } from '../survey/parser'

export interface RunOptions {
  concurrency?: number
  onProgress?: (done: number, total: number) => void
  model?: string
}

async function runOne(persona: Persona, survey: Survey, llm: LlmClient, model?: string): Promise<PersonaResponse> {
  const { system, user } = buildPersonaPrompt(persona, survey)
  try {
    const raw = await llm.complete({ system, user, model })
    const parsed = parsePersonaResponse(raw, survey.questions)
    return { personaId: persona.id, answers: parsed.answers, rawText: raw, status: parsed.valid ? 'ok' : 'failed' }
  } catch {
    return { personaId: persona.id, answers: {}, rawText: '', status: 'failed' }
  }
}

export async function runSurvey(
  personas: Persona[], survey: Survey, llm: LlmClient, opts: RunOptions = {}
): Promise<PersonaResponse[]> {
  const concurrency = Math.max(1, opts.concurrency ?? 8)
  const results: PersonaResponse[] = new Array(personas.length)
  let next = 0, done = 0

  async function worker() {
    while (true) {
      const i = next++
      if (i >= personas.length) return
      results[i] = await runOne(personas[i], survey, llm, opts.model)
      done++
      opts.onProgress?.(done, personas.length)
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, personas.length) }, worker))
  return results
}
