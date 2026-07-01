import type { Persona, SegmentFilter } from '../personas/types'
import type { PersonaResponse, Question } from '../survey/types'
import type { Insights } from '../insights/synthesize'
import { SupabaseStore } from './supabaseStore'
import { SqliteStore } from './sqliteStore'

export type Distributions = Record<string, Record<string, number>>

export interface RunInput {
  title: string; hypothesis: string; productContext: string; model: string
  segment: SegmentFilter; questions: Question[]; personaCount: number; status: string
}

export interface ReportData extends Insights {
  run: { id: string; title: string; hypothesis: string; model: string; questions: Question[] }
  distributions: Distributions
  validCount: number; totalCount: number
}

// 히스토리 목록 한 줄(요약). 본문/응답은 제외.
export interface RunSummary {
  id: string; title: string; hypothesis: string; model: string
  personaCount: number; status: string; createdAt: string; deletedAt: string | null
}

export interface ListRunsOptions { trashOnly?: boolean; limit?: number }

// 데이터 접근 추상화 — Supabase(클라우드/Vercel)와 SQLite(로컬 파일) 두 백엔드를 같은 인터페이스로.
export interface DataStore {
  samplePersonas(filter: SegmentFilter, n: number, seed?: number): Promise<Persona[]>
  createRun(run: RunInput): Promise<string>
  saveResponses(runId: string, responses: PersonaResponse[]): Promise<void>
  saveInsights(runId: string, distributions: Distributions, insights: Insights): Promise<void>
  loadReport(id: string): Promise<ReportData | null>
  // 히스토리/관리
  listRuns(opts?: ListRunsOptions): Promise<RunSummary[]>
  renameRun(id: string, title: string): Promise<void>
  softDeleteRun(id: string): Promise<void>
  restoreRun(id: string): Promise<void>
  deleteRunPermanently(id: string): Promise<void>
}

// 백엔드 선택: DB_BACKEND 명시값 우선, 없으면 SUPABASE_URL 있으면 supabase, 없으면 sqlite.
export function chooseDbBackend(env: Record<string, string | undefined>): 'sqlite' | 'supabase' {
  if (env.DB_BACKEND === 'sqlite' || env.DB_BACKEND === 'supabase') return env.DB_BACKEND
  return env.SUPABASE_URL ? 'supabase' : 'sqlite'
}

export function getStore(): DataStore {
  return chooseDbBackend(process.env) === 'sqlite' ? new SqliteStore() : new SupabaseStore()
}
