'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Question } from '@/lib/survey/types'

interface DraftQuestion { type: Question['type']; text: string; options?: string }
export interface BuilderState {
  title: string; hypothesis: string; productContext: string
  ageMin?: number; ageMax?: number; sex?: string; provinces?: string[]
  personaCount: number; modelKey: string; questions: DraftQuestion[]
}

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

export default function SurveyBuilder() {
  const router = useRouter()
  const [state, setState] = useState<BuilderState>({
    title: '', hypothesis: '', productContext: '', personaCount: 50, modelKey: 'default',
    ageMin: 50, ageMax: 69, questions: [{ type: 'likert', text: '', options: '' }],
  })
  const [busy, setBusy] = useState(false)
  const set = (p: Partial<BuilderState>) => setState(s => ({ ...s, ...p }))

  async function submit() {
    setBusy(true)
    const res = await fetch('/api/runs', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(buildSurveyPayload(state)),
    })
    const json = await res.json()
    setBusy(false)
    if (json.runId) router.push(`/runs/${json.runId}`)
    else alert(json.error ?? '실행 실패')
  }

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-4">
      <h1 className="text-2xl font-bold">Mutda — 새 서베이</h1>
      <input className="w-full border p-2 rounded" placeholder="제목"
        value={state.title} onChange={e => set({ title: e.target.value })} />
      <textarea className="w-full border p-2 rounded" placeholder="검증할 가설"
        value={state.hypothesis} onChange={e => set({ hypothesis: e.target.value })} />
      <textarea className="w-full border p-2 rounded" placeholder="제품 맥락 설명"
        value={state.productContext} onChange={e => set({ productContext: e.target.value })} />
      <div className="flex gap-2">
        <input type="number" className="border p-2 rounded w-24" placeholder="최소나이"
          value={state.ageMin ?? ''} onChange={e => set({ ageMin: e.target.value ? +e.target.value : undefined })} />
        <input type="number" className="border p-2 rounded w-24" placeholder="최대나이"
          value={state.ageMax ?? ''} onChange={e => set({ ageMax: e.target.value ? +e.target.value : undefined })} />
        <input type="number" className="border p-2 rounded w-28" placeholder="인원수"
          value={state.personaCount} onChange={e => set({ personaCount: +e.target.value })} />
      </div>
      {state.questions.map((q, i) => (
        <div key={i} className="border p-3 rounded space-y-2">
          <select value={q.type} onChange={e => {
            const qs = [...state.questions]; qs[i] = { ...q, type: e.target.value as Question['type'] }; set({ questions: qs })
          }}>
            <option value="likert">리커트(1~5)</option><option value="single">단일선택</option>
            <option value="multi">다중선택</option><option value="open">주관식</option>
          </select>
          <input className="w-full border p-2 rounded" placeholder="질문"
            value={q.text} onChange={e => { const qs = [...state.questions]; qs[i] = { ...q, text: e.target.value }; set({ questions: qs }) }} />
          {(q.type === 'single' || q.type === 'multi') && (
            <textarea className="w-full border p-2 rounded" placeholder="선택지(줄바꿈 구분)"
              value={q.options} onChange={e => { const qs = [...state.questions]; qs[i] = { ...q, options: e.target.value }; set({ questions: qs }) }} />
          )}
        </div>
      ))}
      <button className="border px-3 py-1 rounded"
        onClick={() => set({ questions: [...state.questions, { type: 'open', text: '', options: '' }] })}>+ 문항 추가</button>
      <button disabled={busy} className="block w-full bg-black text-white py-3 rounded disabled:opacity-50"
        onClick={submit}>{busy ? '실행 중…' : '서베이 실행'}</button>
      <p className="text-xs text-amber-600">합성 데이터 · 방향성 탐색용 · 절대수치 신뢰 금지</p>
    </div>
  )
}
