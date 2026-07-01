'use client'
import Link from 'next/link'
import DistributionChart from './DistributionChart'
import type { Question } from '@/lib/survey/types'
import type { Insights } from '@/lib/insights/synthesize'
import { MODEL_ID_TO_LABEL } from '@/lib/llm/models'

interface ReportData {
  run: { id?: string; title: string; hypothesis: string; model: string; questions: Question[] }
  distributions: Record<string, Record<string, number>>
  validCount: number; totalCount: number
}

export default function Report({ data }: { data: ReportData & Insights }) {
  const qById = (id: string) => data.run.questions.find(q => q.id === id)
  return (
    <div className="max-w-3xl mx-auto p-6 space-y-8">
      <Link href="/runs" className="inline-block text-sm text-gray-500 hover:text-slate-900">← 히스토리</Link>
      <header>
        <h1 className="text-2xl font-bold">{data.run.title}</h1>
        <p className="text-gray-600">가설: {data.run.hypothesis}</p>
        <p className="text-xs text-amber-600 mt-1">합성 데이터 · 방향성 탐색용 · 절대수치 신뢰 금지</p>
        <p className="text-xs text-gray-500">유효 응답 {data.validCount}/{data.totalCount} · 실행 모델: {MODEL_ID_TO_LABEL[data.run.model] ?? data.run.model}</p>
      </header>

      <section className="space-y-6">
        <h2 className="text-xl font-semibold">① 응답 분포</h2>
        {Object.entries(data.distributions).map(([qid, dist]) => (
          <div key={qid}>
            <h3 className="font-medium">{qById(qid)?.text ?? qid}</h3>
            <DistributionChart dist={dist} />
          </div>
        ))}
      </section>

      <section>
        <h2 className="text-xl font-semibold">② 테마·인사이트</h2>
        <ul className="list-disc pl-5">
          {data.themes.map((t, i) => <li key={i}><b>{t.theme}</b> ({t.frequency}) — {t.summary}</li>)}
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-semibold">③ 대표 인용</h2>
        <ul className="space-y-1">
          {data.quotes.map((q, i) => <li key={i} className="border-l-2 pl-3 italic">&quot;{q.quote}&quot; <span className="text-xs text-gray-500">— {q.theme}</span></li>)}
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-semibold">④ 반론·반대 의견</h2>
        {data.counterarguments.map((c, i) => (
          <div key={i} className="mb-2"><b>{c.point}</b>
            <ul className="list-disc pl-5 text-sm">{c.quotes.map((q, j) => <li key={j}>{q}</li>)}</ul>
          </div>
        ))}
      </section>

      <a className="text-blue-600 underline" href={`/api/runs/${data.run.id ?? ''}/export`}>HTML로 내보내기</a>
      <footer className="text-xs text-gray-400 pt-6">Persona data: NVIDIA Nemotron-Personas-Korea (CC BY 4.0)</footer>
    </div>
  )
}
