import { serverClient } from '../supabase/server'
import { samplePersonas as sampleViaSupabase } from '../personas/repository'
import type { DataStore, RunInput, ReportData, Distributions } from './store'
import type { Persona, SegmentFilter } from '../personas/types'
import type { PersonaResponse } from '../survey/types'
import type { Insights } from '../insights/synthesize'

export class SupabaseStore implements DataStore {
  private db = serverClient()

  samplePersonas(filter: SegmentFilter, n: number, seed = 42): Promise<Persona[]> {
    return sampleViaSupabase(this.db, filter, n, seed)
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
}
