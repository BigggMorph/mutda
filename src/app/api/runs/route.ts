import { NextRequest } from 'next/server'
import { serverClient } from '@/lib/supabase/server'
import { createLlmClient, withRetry } from '@/lib/llm/client'
import { orchestrateRun } from '@/lib/runner/orchestrate'
import { MODELS, type ModelKey } from '@/lib/llm/models'
import type { RunEvent } from '@/lib/runner/events'

export const maxDuration = 300
export const dynamic = 'force-dynamic'

// 진행률을 NDJSON(application/x-ndjson)으로 스트리밍한다.
// 한 줄 = 한 RunEvent: {type:'progress',phase,done?,total?} | {type:'done',runId} | {type:'error',message}
export async function POST(req: NextRequest) {
  const body = await req.json()
  const { survey, filter, personaCount = 50, modelKey = 'default' } = body
  const db = serverClient()
  const model = MODELS[(modelKey as ModelKey) in MODELS ? (modelKey as ModelKey) : 'default']
  const llm = withRetry(createLlmClient(), 2)
  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: RunEvent) => {
        try { controller.enqueue(encoder.encode(JSON.stringify(e) + '\n')) } catch { /* closed */ }
      }
      try {
        const { responses, distributions, insights } = await orchestrateRun({
          db, llm, survey, filter, personaCount: Math.min(personaCount, 200), model,
          onPhase: phase => send({ type: 'progress', phase }),
          onProgress: (done, total) => send({ type: 'progress', phase: 'surveying', done, total }),
        })

        send({ type: 'progress', phase: 'saving' })
        const { data: run, error } = await db.from('runs').insert({
          title: survey.title, hypothesis: survey.hypothesis, product_context: survey.productContext,
          model, segment: filter, questions: survey.questions, persona_count: responses.length, status: 'done',
        }).select('id').single()
        if (error) { send({ type: 'error', message: error.message }); controller.close(); return }

        await db.from('responses').insert(responses.map(r => ({
          run_id: run.id, persona_id: r.personaId, answers: r.answers, raw_text: r.rawText, status: r.status,
        })))
        await db.from('run_insights').insert({
          run_id: run.id, distributions, themes: insights.themes,
          quotes: insights.quotes, counterarguments: insights.counterarguments,
        })
        send({ type: 'done', runId: run.id })
      } catch (e) {
        send({ type: 'error', message: e instanceof Error ? e.message : '실행 실패' })
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'content-type': 'application/x-ndjson; charset=utf-8',
      'cache-control': 'no-store, no-transform',
      'x-accel-buffering': 'no',
    },
  })
}
