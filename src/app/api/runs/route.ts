import { NextRequest, NextResponse } from 'next/server'
import { createLlmClient, withRetry } from '@/lib/llm/client'
import { orchestrateRun } from '@/lib/runner/orchestrate'
import { getStore } from '@/lib/db/store'
import { MODELS, type ModelKey } from '@/lib/llm/models'
import type { RunEvent } from '@/lib/runner/events'

export const maxDuration = 300
export const dynamic = 'force-dynamic'

// 조사 히스토리 목록. ?trash=1 휴지통, ?limit=N
export async function GET(req: NextRequest) {
  const sp = new URL(req.url).searchParams
  const trashOnly = sp.get('trash') === '1'
  const limitParam = sp.get('limit')
  const limit = limitParam ? Math.min(Math.max(1, Number(limitParam) || 0), 500) : undefined
  const runs = await getStore().listRuns({ trashOnly, limit })
  return NextResponse.json(runs)
}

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

        // 페르소나 호출이 전부 실패하면(예: 선택 모델 권한 없음) "완료"로 위장되지 않게 에러로 표면화
        if (responses.length > 0 && !responses.some(r => r.status === 'ok')) {
          send({ type: 'error', message: '선택한 모델로 유효 응답을 얻지 못했습니다. 모델 사용 권한을 확인하세요.' })
          return
        }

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
