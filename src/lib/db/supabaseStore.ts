import { serverClient } from '../supabase/server'
import { samplePersonas as sampleViaSupabase, type PersonaDb } from '../personas/repository'
import type { DataStore, RunInput, ReportData, Distributions, RunSummary, ListRunsOptions } from './store'
import type { Persona, SegmentFilter } from '../personas/types'
import type { PersonaResponse } from '../survey/types'
import type { Insights } from '../insights/synthesize'

export class SupabaseStore implements DataStore {
  private db = serverClient()

  samplePersonas(filter: SegmentFilter, n: number, seed = 42): Promise<Persona[]> {
    // Supabase 빌더를 repository 의 최소 구조 타입으로 취급 (필터를 transform 뒤에 체이닝).
    return sampleViaSupabase(this.db as unknown as PersonaDb, filter, n, seed)
  }

  async createRun(r: RunInput): Promise<string> {
    const { data, error } = await this.db.from('runs').insert({
      title: r.title, hypothesis: r.hypothesis, product_context: r.productContext, model: r.model,
      segment: r.segment, questions: r.questions, persona_count: r.personaCount, status: r.status,
    }).select('id').single()
    if (error) throw new Error(error.message)
    return data.id as string
  }

  async saveResponses(runId: string, responses: PersonaResponse[]): Promise<void> {
    const { error } = await this.db.from('responses').insert(responses.map(r => ({
      run_id: runId, persona_id: r.personaId, answers: r.answers, raw_text: r.rawText, status: r.status,
    })))
    if (error) throw new Error(error.message)
  }

  async saveInsights(runId: string, distributions: Distributions, insights: Insights): Promise<void> {
    const { error } = await this.db.from('run_insights').insert({
      run_id: runId, distributions, themes: insights.themes,
      quotes: insights.quotes, counterarguments: insights.counterarguments,
    })
    if (error) throw new Error(error.message)
  }

  async loadReport(id: string): Promise<ReportData | null> {
    const { data: run } = await this.db.from('runs').select('*').eq('id', id).single()
    if (!run) return null
    const { data: ins } = await this.db.from('run_insights').select('*').eq('run_id', id).single()
    const { count: totalCount } = await this.db.from('responses').select('*', { count: 'exact', head: true }).eq('run_id', id)
    const { count: validCount } = await this.db.from('responses')
      .select('*', { count: 'exact', head: true }).eq('run_id', id).eq('status', 'ok')
    return {
      run, distributions: ins?.distributions ?? {}, themes: ins?.themes ?? [],
      quotes: ins?.quotes ?? [], counterarguments: ins?.counterarguments ?? [],
      validCount: validCount ?? 0, totalCount: totalCount ?? 0,
    }
  }

  async listRuns(opts: ListRunsOptions = {}): Promise<RunSummary[]> {
    let q = this.db.from('runs')
      .select('id,title,hypothesis,model,persona_count,status,created_at,deleted_at')
      .order('created_at', { ascending: false })
      .limit(opts.limit ?? 200)
    q = opts.trashOnly ? q.not('deleted_at', 'is', null) : q.is('deleted_at', null)
    const { data, error } = await q
    if (error) throw new Error(error.message)
    return (data ?? []).map((r: Record<string, unknown>) => ({
      id: r.id as string, title: r.title as string, hypothesis: r.hypothesis as string,
      model: r.model as string, personaCount: r.persona_count as number, status: r.status as string,
      createdAt: r.created_at as string, deletedAt: (r.deleted_at as string) ?? null,
    }))
  }

  async renameRun(id: string, title: string): Promise<void> {
    const { error } = await this.db.from('runs').update({ title }).eq('id', id)
    if (error) throw new Error(error.message)
  }

  async softDeleteRun(id: string): Promise<void> {
    const { error } = await this.db.from('runs').update({ deleted_at: new Date().toISOString() }).eq('id', id)
    if (error) throw new Error(error.message)
  }

  async restoreRun(id: string): Promise<void> {
    const { error } = await this.db.from('runs').update({ deleted_at: null }).eq('id', id)
    if (error) throw new Error(error.message)
  }

  async deleteRunPermanently(id: string): Promise<void> {
    // responses / run_insights 는 on delete cascade 로 자동 정리
    const { error } = await this.db.from('runs').delete().eq('id', id)
    if (error) throw new Error(error.message)
  }
}
