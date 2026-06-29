import { NextRequest, NextResponse } from 'next/server'
import { serverClient } from '@/lib/supabase/server'
import { createLlmClient, withRetry } from '@/lib/llm/client'
import { orchestrateRun } from '@/lib/runner/orchestrate'
import { MODELS, type ModelKey } from '@/lib/llm/models'

export const maxDuration = 300

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { survey, filter, personaCount = 50, modelKey = 'default' } = body
  const db = serverClient()
  const model = MODELS[(modelKey as ModelKey) in MODELS ? (modelKey as ModelKey) : 'default']
  // 계획 보강: createLlmClient()가 LLM_BACKEND(cli/api)를 보고 적절한 클라이언트를 고른다.
  const llm = withRetry(createLlmClient(), 2)

  const { responses, distributions, insights } =
    await orchestrateRun({ db, llm, survey, filter, personaCount: Math.min(personaCount, 200), model })

  const { data: run, error } = await db.from('runs').insert({
    title: survey.title, hypothesis: survey.hypothesis, product_context: survey.productContext,
    model, segment: filter, questions: survey.questions, persona_count: responses.length, status: 'done',
  }).select('id').single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await db.from('responses').insert(responses.map(r => ({
    run_id: run.id, persona_id: r.personaId, answers: r.answers, raw_text: r.rawText, status: r.status,
  })))
  await db.from('run_insights').insert({
    run_id: run.id, distributions, themes: insights.themes,
    quotes: insights.quotes, counterarguments: insights.counterarguments,
  })
  return NextResponse.json({ runId: run.id })
}
