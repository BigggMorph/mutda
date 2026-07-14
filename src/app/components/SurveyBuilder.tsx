'use client'
import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { Question } from '@/lib/survey/types'
import { parseNdjson, type RunPhase } from '@/lib/runner/events'
import { MODEL_OPTIONS, type ModelKey } from '@/lib/llm/models'
import RunProgress from './RunProgress'

interface DraftQuestion { type: Question['type']; text: string; options?: string }
export interface BuilderState {
  title: string; hypothesis: string; productContext: string
  ageMin?: number; ageMax?: number; sex?: string; provinces?: string[]
  personaCount: number; modelKey: ModelKey; questions: DraftQuestion[]
}

// ── 페르소나 풀/서베이 한계 (한 곳에서 관리)
const AGE_FLOOR = 19, AGE_CEIL = 79, COUNT_MIN = 1, COUNT_MAX = 200

const AGE_PRESETS = [
  { label: '시니어 60~79세', min: 60, max: 79 },
  { label: '5060 50~69세', min: 50, max: 69 },
  { label: '자녀세대 40~59세', min: 40, max: 59 },
  { label: '전체 19~79세', min: AGE_FLOOR, max: AGE_CEIL },
]
// 값은 반드시 페르소나 풀과 일치: 전체='' → filter.sex 미전송, 남자/여자는 데이터 문자열 그대로
const SEX_OPTIONS = [
  { label: '전체', value: '' },
  { label: '남자', value: '남자' },
  { label: '여자', value: '여자' },
]
const QUESTION_TYPES: { value: Question['type']; name: string; desc: string; example: string }[] = [
  { value: 'likert', name: '리커트 척도 — 1~5점 동의', desc: '하나의 문장에 얼마나 동의하는지 1~5점으로 답합니다. 관심도·구매의향처럼 ‘정도’를 잴 때 쓰세요. 척도는 1 전혀 ~ 5 매우로 자동 설정됩니다.', example: '예: 이런 서비스가 있다면 이용해보고 싶다' },
  { value: 'single', name: '단일선택 — 하나만', desc: '여러 보기 중 하나만 고릅니다. 가격대처럼 답이 ‘하나’일 때 쓰세요.', example: '예: 적정한 월 구독료는? → 무료 / 월 5,000원 / 월 9,900원' },
  { value: 'multi', name: '다중선택 — 해당 모두', desc: '해당하는 것을 모두 고릅니다. 사용 이유·우려처럼 답이 ‘여러 개’일 수 있을 때 쓰세요.', example: '예: 어떤 점이 끌리나요? → 보기 여러 개 동시 선택' },
  { value: 'open', name: '주관식 — 자유 서술', desc: '자유롭게 서술합니다. 답변에서 테마·대표 인용·반론을 뽑아 리포트에 씁니다. 속마음·망설임을 들을 때 가장 좋아요.', example: '예: 이 서비스에서 가장 망설여지는 점은 무엇인가요?' },
]
const OPTIONS_PLACEHOLDER = '한 줄에 하나씩 입력하세요\n무료\n월 5,000원\n월 9,900원'

// ── payload 계약(테스트 의존): 출력 형태 불변 ──
export function buildSurveyPayload(s: BuilderState) {
  const questions: Question[] = s.questions
    .filter(q => q.text.trim())
    .map((q, i) => {
      const base = { id: `q${i + 1}`, type: q.type, text: q.text.trim() }
      if (q.type === 'likert') return { ...base, scale: { min: 1, max: 5, minLabel: '전혀', maxLabel: '매우' } }
      if (q.type === 'single' || q.type === 'multi')
        return { ...base, options: (q.options ?? '').split('\n').map(o => o.trim()).filter(Boolean) }
      return base
    })
  const filter: Record<string, unknown> = {}
  if (s.ageMin != null) filter.ageMin = s.ageMin
  if (s.ageMax != null) filter.ageMax = s.ageMax
  if (s.sex) filter.sex = s.sex
  if (s.provinces?.length) filter.provinces = s.provinces
  return {
    survey: { title: s.title, hypothesis: s.hypothesis, productContext: s.productContext, questions },
    filter, personaCount: s.personaCount, modelKey: s.modelKey,
  }
}

// ── 순수 헬퍼(테스트 대상) ──
export function clampInt(v: number, lo: number, hi: number): number {
  if (Number.isNaN(v)) return lo
  return Math.max(lo, Math.min(hi, Math.round(v)))
}

function ageLabel(min?: number, max?: number): string {
  const lo = min ?? AGE_FLOOR, hi = max ?? AGE_CEIL
  if (lo <= AGE_FLOOR && hi >= AGE_CEIL) return '전 연령'
  return `${lo}~${hi}세`
}

export function summarize(s: BuilderState): { text: string; ageError: boolean } {
  const ageError = s.ageMin != null && s.ageMax != null && s.ageMin > s.ageMax
  if (ageError) return { text: '나이 범위를 확인해 주세요', ageError: true }
  const sex = s.sex ? s.sex : '남녀'
  const qc = s.questions.filter(q => q.text.trim()).length
  return { text: `${ageLabel(s.ageMin, s.ageMax)} · ${sex} ${s.personaCount}명에게 ${qc}개 문항을 묻습니다`, ageError: false }
}

export default function SurveyBuilder() {
  const router = useRouter()
  const [state, setState] = useState<BuilderState>({
    title: '', hypothesis: '', productContext: '', personaCount: 50, modelKey: 'default',
    ageMin: 50, ageMax: 69, sex: '', questions: [{ type: 'likert', text: '', options: '' }],
  })
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ phase: RunPhase; done?: number; total?: number }>({ phase: 'sampling' })
  const [elapsedMs, setElapsedMs] = useState(0)
  const startedAt = useRef(0)
  const abortRef = useRef<AbortController | null>(null)
  const set = (p: Partial<BuilderState>) => setState(s => ({ ...s, ...p }))
  const setQ = (i: number, p: Partial<DraftQuestion>) =>
    setState(s => ({ ...s, questions: s.questions.map((q, j) => (j === i ? { ...q, ...p } : q)) }))

  const { text: summaryText, ageError } = summarize(state)
  const activePreset = AGE_PRESETS.findIndex(p => p.min === state.ageMin && p.max === state.ageMax)

  // 실행 중 경과 시간 갱신
  useEffect(() => {
    if (!busy) return
    const id = setInterval(() => setElapsedMs(Date.now() - startedAt.current), 250)
    return () => clearInterval(id)
  }, [busy])

  async function submit() {
    const ac = new AbortController()
    abortRef.current = ac
    startedAt.current = Date.now()
    setElapsedMs(0)
    setProgress({ phase: 'sampling' })
    setBusy(true)
    try {
      const res = await fetch('/api/runs', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(buildSurveyPayload(state)), signal: ac.signal,
      })
      if (!res.body) throw new Error('스트리밍 응답을 받지 못했습니다')
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const { events, rest } = parseNdjson(buffer)
        buffer = rest
        for (const e of events) {
          if (e.type === 'progress') setProgress({ phase: e.phase, done: e.done, total: e.total })
          else if (e.type === 'done') { router.push(`/runs/${e.runId}`); return }
          else if (e.type === 'error') { alert(e.message ?? '실행 실패'); setBusy(false); return }
        }
      }
      setBusy(false) // done 이벤트 없이 스트림이 끝난 경우
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') { setBusy(false); return } // 사용자가 취소
      alert('실행 실패: ' + (err instanceof Error ? err.message : ''))
      setBusy(false)
    }
  }

  function cancel() {
    abortRef.current?.abort()
    setBusy(false)
  }

  if (busy) {
    return <RunProgress phase={progress.phase} done={progress.done} total={progress.total}
      elapsedMs={elapsedMs} title={state.title} onCancel={cancel} />
  }

  const fieldCls = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:border-slate-400'
  const labelCls = 'block text-sm font-medium text-gray-800 mb-1'
  const helpCls = 'mt-1 text-xs text-gray-500 leading-relaxed'
  const legendCls = 'px-1 text-sm font-semibold text-gray-700'

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-2xl mx-auto px-6 py-10 space-y-7">
        <header className="space-y-1">
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">Mutda<span className="text-slate-400 font-normal"> — 새 서베이</span></h1>
            <Link href="/runs" className="shrink-0 pt-1 text-sm text-slate-600 hover:text-slate-900">조사 히스토리 →</Link>
          </div>
          <p className="text-sm text-gray-500">합성 페르소나 패널에게 누구에게 무엇을 물을지 정하고 실행하세요.</p>
        </header>

        {/* 서베이 기본 */}
        <div className="space-y-4">
          <div>
            <label htmlFor="f-title" className={labelCls}>서베이 제목</label>
            <input id="f-title" className={fieldCls} placeholder="예: 이어 — 부모 자서전 선결제 수요검증"
              value={state.title} onChange={e => set({ title: e.target.value })} />
            <p className={helpCls}>리포트에서 이 서베이를 알아볼 이름이에요.</p>
          </div>
          <div>
            <label htmlFor="f-hyp" className={labelCls}>검증할 가설</label>
            <textarea id="f-hyp" rows={2} className={fieldCls} placeholder="한 문장으로"
              value={state.hypothesis} onChange={e => set({ hypothesis: e.target.value })} />
            <p className={helpCls}>이 서베이로 확인하려는 한 문장. 예: 60대는 부모의 인생 이야기를 책으로 남기는 데 돈을 낼 의향이 있다. 응답자 페르소나에게는 보이지 않고, 리포트 대조와 반론 추출에만 쓰여요.</p>
          </div>
          <div>
            <label htmlFor="f-ctx" className={labelCls}>제품 맥락</label>
            <textarea id="f-ctx" rows={2} className={fieldCls} placeholder="페르소나가 판단할 제품 설명"
              value={state.productContext} onChange={e => set({ productContext: e.target.value })} />
            <p className={helpCls}>페르소나가 판단할 수 있도록 제품을 1~3문장으로 설명하세요. 응답 품질에 직접 영향을 줍니다.</p>
          </div>
        </div>

        {/* 누구에게 */}
        <fieldset className="rounded-xl border border-gray-200 bg-white p-5 space-y-4">
          <legend className={legendCls}>누구에게 물어볼까요?</legend>

          <div>
            <span className={labelCls}>나이 범위</span>
            <div className="flex flex-wrap gap-2 mb-3">
              {AGE_PRESETS.map((p, i) => (
                <button key={p.label} type="button"
                  onClick={() => set({ ageMin: p.min, ageMax: p.max })}
                  className={`rounded-full px-3 py-1.5 text-xs border transition-colors ${
                    activePreset === i ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'}`}>
                  {p.label}
                </button>
              ))}
            </div>
            <div className="flex items-end gap-3">
              <div>
                <label htmlFor="f-agemin" className="block text-xs text-gray-500 mb-1">최소 나이</label>
                <div className="relative">
                  <input id="f-agemin" type="number" inputMode="numeric" min={AGE_FLOOR} max={AGE_CEIL}
                    className={`${fieldCls} w-28 pr-8`} value={state.ageMin ?? ''}
                    onChange={e => set({ ageMin: e.target.value ? +e.target.value : undefined })}
                    onBlur={e => e.target.value && set({ ageMin: clampInt(+e.target.value, AGE_FLOOR, AGE_CEIL) })} />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">세</span>
                </div>
              </div>
              <span className="pb-2 text-gray-400">~</span>
              <div>
                <label htmlFor="f-agemax" className="block text-xs text-gray-500 mb-1">최대 나이</label>
                <div className="relative">
                  <input id="f-agemax" type="number" inputMode="numeric" min={AGE_FLOOR} max={AGE_CEIL}
                    className={`${fieldCls} w-28 pr-8`} value={state.ageMax ?? ''}
                    onChange={e => set({ ageMax: e.target.value ? +e.target.value : undefined })}
                    onBlur={e => e.target.value && set({ ageMax: clampInt(+e.target.value, AGE_FLOOR, AGE_CEIL) })} />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">세</span>
                </div>
              </div>
            </div>
            {ageError
              ? <p className="mt-1 text-xs text-red-600">최소 나이가 최대보다 큽니다.</p>
              : <p className={helpCls}>페르소나 풀은 19~79세입니다. 자주 쓰는 범위는 위 버튼으로 빠르게 채우고, 숫자로 미세조정하세요.</p>}
          </div>

          <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
            <div>
              <label htmlFor="f-sex" className={labelCls}>성별</label>
              <select id="f-sex" className={`${fieldCls} w-32`} value={state.sex ?? ''}
                onChange={e => set({ sex: e.target.value })}>
                {SEX_OPTIONS.map(o => <option key={o.label} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="f-count" className={labelCls}>응답 인원</label>
              <div className="relative">
                <input id="f-count" type="number" inputMode="numeric" min={COUNT_MIN} max={COUNT_MAX}
                  className={`${fieldCls} w-32 pr-8`} value={state.personaCount}
                  onChange={e => set({ personaCount: e.target.value ? +e.target.value : 0 })}
                  onBlur={e => set({ personaCount: clampInt(+e.target.value, COUNT_MIN, COUNT_MAX) })} />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">명</span>
              </div>
            </div>
          </div>
          <p className={helpCls}>방향성 탐색은 50명이면 충분해요. 많을수록 분포가 안정적이지만 실행이 길어집니다. (기본 50명 · 최대 200명)</p>
        </fieldset>

        {/* 무엇을 */}
        <fieldset className="rounded-xl border border-gray-200 bg-white p-5 space-y-4">
          <legend className={legendCls}>무엇을 물어볼까요?</legend>
          {state.questions.map((q, i) => {
            const meta = QUESTION_TYPES.find(t => t.value === q.type)!
            return (
              <div key={i} className="rounded-lg border border-gray-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-500">문항 {i + 1}</span>
                  {state.questions.length > 1 && (
                    <button type="button" className="text-xs text-gray-400 hover:text-red-600"
                      onClick={() => set({ questions: state.questions.filter((_, j) => j !== i) })}>삭제</button>
                  )}
                </div>
                <div>
                  <label htmlFor={`q-${i}-type`} className="block text-xs text-gray-500 mb-1">문항 유형</label>
                  <select id={`q-${i}-type`} aria-describedby={`q-${i}-help`} className={`${fieldCls}`}
                    value={q.type} onChange={e => setQ(i, { type: e.target.value as Question['type'] })}>
                    {QUESTION_TYPES.map(t => <option key={t.value} value={t.value}>{t.name}</option>)}
                  </select>
                  <p id={`q-${i}-help`} className="mt-2 rounded-md bg-gray-50 border border-gray-100 px-3 py-2 text-xs text-gray-600 leading-relaxed">
                    {meta.desc}<br /><span className="text-gray-400">{meta.example}</span>
                  </p>
                </div>
                <div>
                  <label htmlFor={`q-${i}-text`} className="block text-xs text-gray-500 mb-1">질문</label>
                  <input id={`q-${i}-text`} className={fieldCls} placeholder="페르소나에게 물어볼 질문"
                    value={q.text} onChange={e => setQ(i, { text: e.target.value })} />
                </div>
                {(q.type === 'single' || q.type === 'multi') && (
                  <div>
                    <label htmlFor={`q-${i}-opts`} className="block text-xs text-gray-500 mb-1">선택지 (한 줄에 하나)</label>
                    <textarea id={`q-${i}-opts`} rows={3} className={fieldCls} placeholder={OPTIONS_PLACEHOLDER}
                      value={q.options ?? ''} onChange={e => setQ(i, { options: e.target.value })} />
                  </div>
                )}
              </div>
            )
          })}
          <button type="button" className="text-sm font-medium text-slate-700 hover:text-slate-900"
            onClick={() => set({ questions: [...state.questions, { type: 'open', text: '', options: '' }] })}>
            + 문항 추가
          </button>
        </fieldset>

        {/* 실행 옵션 */}
        <div>
          <label htmlFor="f-model" className={labelCls}>실행 모델</label>
          <select id="f-model" aria-describedby="f-model-help" className={`${fieldCls} w-56`}
            value={state.modelKey} onChange={e => set({ modelKey: e.target.value as ModelKey })}>
            {MODEL_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <p id="f-model-help" className={helpCls}>
            {MODEL_OPTIONS.find(o => o.value === state.modelKey)?.hint}
          </p>
        </div>

        {/* 요약 + 실행 */}
        <div className="space-y-3">
          <div className={`rounded-lg border px-4 py-3 text-sm ${
            ageError ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
            {summaryText}
          </div>
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-3 py-2">
            합성 데이터 · 방향성 탐색용 · 절대수치 신뢰 금지
          </p>
          <button disabled={busy || ageError} onClick={submit}
            className="block w-full bg-slate-900 text-white py-3 rounded-lg font-medium hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed">
            {busy ? '실행 중…' : '서베이 실행'}
          </button>
        </div>
      </div>
    </div>
  )
}
