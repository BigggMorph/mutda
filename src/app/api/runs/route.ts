import { NextRequest } from 'next/server'
import { createLlmClient, withRetry } from '@/lib/llm/client'
import { orchestrateRun } from '@/lib/runner/orchestrate'
import { getStore } from '@/lib/db/store'
import { MODELS, type ModelKey } from '@/lib/llm/models'
import type { RunEvent } from '@/lib/runner/events'

export const maxDuration = 300
export const dynamic = 'force-dynamic'

// 진행률을 NDJSON(application/x-ndjson)으로 스트리밍한다.
// 한 줄 = 한 RunEvent: {type:'progress',phase,done?,total?} | {type:'done',runId} | {type:'error',message}
export async function POST(req: NextRequest) {
  const body = await req.json()
  const { survey, filter, personaCount = 50, modelKey = 'default' } = body
  const store = getStore()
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
          store, llm, survey, filter, personaCount: Math.min(personaCount, 200), model,
          onPhase: phase => send({ type: 'progress', phase }),
          onProgress: (done, total) => send({ type: 'progress', phase: 'surveying', done, total }),
        })

        send({ type: 'progress', phase: 'saving' })
        const runId = await store.createRun({
          title: survey.title, hypothesis: survey.hypothesis, productContext: survey.productContext,
          model, segment: filter, questions: survey.questions, personaCount: responses.length, status: 'done',
        })
        await store.saveResponses(runId, responses)
        await store.saveInsights(runId, distributions, insights)
        send({ type: 'done', runId })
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
