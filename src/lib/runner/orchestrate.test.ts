import { describe, it, expect, vi } from 'vitest'
import { orchestrateRun } from './orchestrate'
import type { LlmClient } from '../llm/client'
import type { DataStore } from '../db/store'
import type { Persona } from '../personas/types'

function fakeStore(personas: Persona[]): DataStore {
  return {
    samplePersonas: async () => personas,
    createRun: async () => 'run-1',
    saveResponses: async () => {},
    saveInsights: async () => {},
    loadReport: async () => null,
    listRuns: async () => [],
    renameRun: async () => {},
    softDeleteRun: async () => {},
    restoreRun: async () => {},
    deleteRunPermanently: async () => {},
  }
}

const personas: Persona[] = Array.from({ length: 3 }, (_, i) => ({
  id: `p${i}`, age: 55, sex: '여자', province: '서울특별시', district: null,
  occupation: null, maritalStatus: null, familyType: null,
  personaConcise: '', personaFull: 'desc',
}))

const survey = {
  title: 't', hypothesis: 'h', productContext: 'c',
  questions: [
    { id: 'q1', type: 'likert' as const, text: '', scale: { min: 1, max: 5 } },
    { id: 'q2', type: 'open' as const, text: '' },
  ],
}

const llm = (): LlmClient => ({
  complete: vi.fn(async ({ system }) =>
    system.includes('애널리스트')
      ? '{"themes":[],"quotes":[],"counterarguments":[]}'
      : '{"q1": 4, "q2": "이유"}'),
})

describe('orchestrateRun', () => {
  it('runs survey over sampled personas and returns distributions + insights', async () => {
    const out = await orchestrateRun({
      store: fakeStore(personas), llm: llm(), survey, filter: { ageMin: 50, ageMax: 69 }, personaCount: 3,
    })
    expect(out.responses).toHaveLength(3)
    expect(out.distributions.q1).toEqual({ '4': 3 })
    expect(out.insights).toEqual({ themes: [], quotes: [], counterarguments: [] })
  })

  it('emits phase callbacks in order and progress up to total', async () => {
    const phases: string[] = []
    let lastDone = 0
    await orchestrateRun({
      store: fakeStore(personas), llm: llm(), survey, filter: {}, personaCount: 3,
      onPhase: p => phases.push(p), onProgress: d => { lastDone = d },
    })
    expect(phases).toEqual(['sampling', 'surveying', 'synthesizing'])
    expect(lastDone).toBe(3)
  })
})
