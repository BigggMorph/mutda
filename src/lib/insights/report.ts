import type { Question } from '../survey/types'
import type { Insights } from './synthesize'

export interface ReportData extends Insights {
  run: { id: string; title: string; hypothesis: string; questions: Question[] }
  distributions: Record<string, Record<string, number>>
  validCount: number; totalCount: number
}

// 리포트 데이터 단일 로더 — GET API, HTML export, 리포트 페이지가 모두 이걸 직접 호출한다.
// (페이지가 자기 API를 HTTP로 재호출하지 않으므로 base URL/배포 환경에 의존하지 않는다.)
export async function loadReportData(db: any, id: string): Promise<ReportData | null> {
  const { data: run } = await db.from('runs').select('*').eq('id', id).single()
  if (!run) return null
  const { data: ins } = await db.from('run_insights').select('*').eq('run_id', id).single()
  const { count: totalCount } = await db.from('responses').select('*', { count: 'exact', head: true }).eq('run_id', id)
  const { count: validCount } = await db.from('responses')
    .select('*', { count: 'exact', head: true }).eq('run_id', id).eq('status', 'ok')
  return {
    run, distributions: ins?.distributions ?? {}, themes: ins?.themes ?? [],
    quotes: ins?.quotes ?? [], counterarguments: ins?.counterarguments ?? [],
    validCount: validCount ?? 0, totalCount: totalCount ?? 0,
  }
}
