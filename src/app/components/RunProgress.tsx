'use client'
import { PHASES, phaseLabel, overallPercent, type RunPhase } from '@/lib/runner/events'

const STEP_LABELS: Record<string, string> = {
  sampling: '표집', surveying: '응답 수집', synthesizing: '합성', saving: '저장',
}

function fmtElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export default function RunProgress({ phase, done, total, elapsedMs, title, onCancel }: {
  phase: RunPhase; done?: number; total?: number; elapsedMs: number; title?: string; onCancel?: () => void
}) {
  const pct = overallPercent(phase, done ?? 0, total ?? 0)
  const current = PHASES.indexOf(phase)

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-6 py-10">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 shadow-sm space-y-6">
        <div className="flex items-center gap-3">
          <span className="inline-block h-5 w-5 shrink-0 rounded-full border-2 border-slate-200 border-t-slate-900 animate-spin" aria-hidden />
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-gray-900">{title ? `‘${title}’ 실행 중` : '서베이 실행 중'}</h2>
            <p className="text-sm text-slate-600">{phaseLabel(phase, done, total)} 중…</p>
          </div>
          <span className="ml-auto shrink-0 text-xs tabular-nums text-gray-400" aria-label="경과 시간">{fmtElapsed(elapsedMs)}</span>
        </div>

        <div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-slate-900 transition-all duration-500 ease-out" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-1 flex justify-between text-xs text-gray-400">
            <span className="tabular-nums">{pct}%</span>
            {phase === 'surveying' && total ? <span className="tabular-nums">{done ?? 0} / {total}명</span> : null}
          </div>
        </div>

        <ol className="grid grid-cols-4 gap-1">
          {PHASES.map((p, i) => {
            const state = i < current ? 'done' : i === current ? 'active' : 'todo'
            return (
              <li key={p} className="flex flex-col items-center gap-1.5">
                <span className={
                  'flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ' +
                  (state === 'done' ? 'bg-slate-900 text-white'
                    : state === 'active' ? 'bg-slate-900 text-white ring-4 ring-slate-200 animate-pulse'
                      : 'bg-gray-100 text-gray-400')
                }>{state === 'done' ? '✓' : i + 1}</span>
                <span className={'text-[11px] ' + (state === 'todo' ? 'text-gray-400' : 'text-gray-700')}>{STEP_LABELS[p]}</span>
              </li>
            )
          })}
        </ol>

        <p className="text-xs leading-relaxed text-gray-500">
          페르소나마다 개별 LLM 호출이라 인원·문항 수에 따라 1~수 분 걸릴 수 있어요. 이 창을 닫지 마세요.
        </p>
        <p className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
          합성 데이터 · 방향성 탐색용 · 절대수치 신뢰 금지
        </p>
        {onCancel && (
          <button type="button" onClick={onCancel} className="text-xs text-gray-400 hover:text-red-600">
            취소하고 돌아가기
          </button>
        )}
      </div>
    </div>
  )
}
