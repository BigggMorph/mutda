// 실행 진행률 스트리밍(NDJSON) 이벤트 — 서버(route)와 클라이언트(SurveyBuilder) 공용 순수 모듈.
export type RunPhase = 'sampling' | 'surveying' | 'synthesizing' | 'saving' | 'done'

export type RunEvent =
  | { type: 'progress'; phase: RunPhase; done?: number; total?: number }
  | { type: 'done'; runId: string }
  | { type: 'error'; message: string }

export const PHASES: RunPhase[] = ['sampling', 'surveying', 'synthesizing', 'saving']

const LABELS: Record<string, string> = {
  sampling: '페르소나 표집',
  surveying: '응답 수집',
  synthesizing: '인사이트 합성',
  saving: '저장',
  done: '완료',
}

// 스트림 청크에서 완성된 NDJSON 라인만 파싱하고, 끝의 미완성 조각은 rest로 돌려준다.
export function parseNdjson(buffer: string): { events: RunEvent[]; rest: string } {
  const parts = buffer.split('\n')
  const rest = parts.pop() ?? ''
  const events: RunEvent[] = []
  for (const p of parts) {
    const s = p.trim()
    if (!s) continue
    try { events.push(JSON.parse(s) as RunEvent) } catch { /* 미완성/잡음 라인 무시 */ }
  }
  return { events, rest }
}

export function phaseLabel(phase: string, done?: number, total?: number): string {
  const base = LABELS[phase] ?? '준비'
  if (phase === 'surveying' && total) return `${base} ${done ?? 0}/${total}`
  return base
}

// 단계 가중치로 전체 진행률(0~100)을 단조 증가시킨다(표집 5 → 수집 5~85 → 합성 90 → 저장 97 → 완료 100).
export function overallPercent(phase: string, done = 0, total = 0): number {
  switch (phase) {
    case 'sampling': return 5
    case 'surveying': return total ? 5 + Math.round((done / total) * 80) : 5
    case 'synthesizing': return 90
    case 'saving': return 97
    case 'done': return 100
    default: return 0
  }
}
