import type { LlmClient } from '../llm/client'
import type { Survey, PersonaResponse } from '../survey/types'
import type { SegmentFilter } from '../personas/types'
import { samplePersonas } from '../personas/repository'
import { runSurvey } from './runner'
import { computeDistribution } from '../insights/distribution'
import { synthesizeInsights, type Insights } from '../insights/synthesize'

export type RunPhase = 'sampling' | 'surveying' | 'synthesizing' | 'saving'

export interface OrchestrateArgs {
  db: any; llm: LlmClient; survey: Survey; filter: SegmentFilter
  personaCount: number; model?: string
  onProgress?: (done: number, total: number) => void
  onPhase?: (phase: RunPhase) => void
}

export async function orchestrateRun(args: OrchestrateArgs): Promise<{
  responses: PersonaResponse[]
  distributions: Record<string, Record<string, number>>
  insights: Insights
}> {
  args.onPhase?.('sampling')
  const personas = await samplePersonas(args.db, args.filter, args.personaCount)
  args.onPhase?.('surveying')
  const responses = await runSurvey(personas, args.survey, args.llm, {
    concurrency: 8, model: args.model, onProgress: args.onProgress,
  })
  const distributions = computeDistribution(args.survey.questions, responses)
  args.onPhase?.('synthesizing')
  const insights = await synthesizeInsights(args.survey, responses, args.llm, args.model)
  return { responses, distributions, insights }
}
