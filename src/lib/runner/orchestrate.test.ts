import { describe, it, expect, vi } from 'vitest'
import { orchestrateRun } from './orchestrate'
import type { LlmClient } from '../llm/client'

function fakeDb(rows: any[]) {
  const q: any = {
    select: () => q, limit: () => q, gte: () => q, lte: () => q, eq: () => q, in: () => q,
    then: (res: any) => Promise.resolve({ data: rows, error: null }).then(res),
  }
  return { from: () => q }
}

describe('orchestrateRun', () => {
  it('runs survey over sampled personas and returns distributions + insights', async () => {
    const rows = Array.from({ length: 3 }, (_, i) => ({
      id: `p${i}`, age: 55, sex: 'F', province: '서울특별시', district: null,
      occupation: null, marital_status: null, family_type: null,
      persona_concise: '', persona_full: 'desc',
    }))
    const llm: LlmClient = { complete: vi.fn(async ({ system }) =>
      system.includes('애널리스트')
        ? '{"themes":[],"quotes":[],"counterarguments":[]}'
        : '{"q1": 4, "q2": "이유"}') }
    const survey = {
      title: 't', hypothesis: 'h', productContext: 'c',
      questions: [
        { id: 'q1', type: 'likert' as const, text: '', scale: { min: 1, max: 5 } },
        { id: 'q2', type: 'open' as const, text: '' },
      ],
    }
    const out = await orchestrateRun({
      db: fakeDb(rows), llm, survey, filter: { ageMin: 50, ageMax: 69 }, personaCount: 3,
    })
    expect(out.responses).toHaveLength(3)
    expect(out.distributions.q1).toEqual({ '4': 3 })
    expect(out.insights).toEqual({ themes: [], quotes: [], counterarguments: [] })
  })

  it('emits phase callbacks in order and progress up to total', async () => {
    const rows = Array.from({ length: 3 }, (_, i) => ({
      id: `p${i}`, age: 55, sex: 'F', province: '서울특별시', district: null,
      occupation: null, marital_status: null, family_type: null,
      persona_concise: '', persona_full: 'desc',
    }))
    const llm: LlmClient = { complete: vi.fn(async ({ system }) =>
      system.includes('애널리스트') ? '{"themes":[],"quotes":[],"counterarguments":[]}' : '{"q1": 4}') }
    const survey = {
      title: 't', hypothesis: 'h', productContext: 'c',
      questions: [{ id: 'q1', type: 'likert' as const, text: '', scale: { min: 1, max: 5 } }],
    }
    const phases: string[] = []
    let lastDone = 0
    await orchestrateRun({
      db: fakeDb(rows), llm, survey, filter: {}, personaCount: 3,
      onPhase: p => phases.push(p), onProgress: d => { lastDone = d },
    })
    expect(phases).toEqual(['sampling', 'surveying', 'synthesizing'])
    expect(lastDone).toBe(3)
  })
})
