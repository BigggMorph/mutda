import { describe, it, expect, vi } from 'vitest'
import { runSurvey } from './runner'
import type { LlmClient } from '../llm/client'
import type { Persona } from '../personas/types'
import type { Survey } from '../survey/types'

const personas: Persona[] = Array.from({ length: 5 }, (_, i) => ({
  id: `p${i}`, age: 50, sex: 'F', province: '서울특별시', district: null,
  occupation: null, maritalStatus: null, familyType: null,
  personaConcise: '', personaFull: 'desc',
}))
const survey: Survey = {
  title: 't', hypothesis: 'h', productContext: 'c',
  questions: [{ id: 'q1', type: 'likert', text: '', scale: { min: 1, max: 5 } }],
}

describe('runSurvey', () => {
  it('returns one response per persona and reports progress', async () => {
    const llm: LlmClient = { complete: vi.fn(async () => '{"q1": 4}') }
    const seen: number[] = []
    const out = await runSurvey(personas, survey, llm, { concurrency: 2, onProgress: d => seen.push(d) })
    expect(out).toHaveLength(5)
    expect(out.every(r => r.status === 'ok' && r.answers.q1 === 4)).toBe(true)
    expect(seen[seen.length - 1]).toBe(5)
  })
  it('marks failed when llm returns unparseable output, without aborting others', async () => {
    let n = 0
    const llm: LlmClient = { complete: vi.fn(async () => (n++ === 0 ? 'garbage' : '{"q1": 3}')) }
    const out = await runSurvey(personas, survey, llm, { concurrency: 5 })
    expect(out.filter(r => r.status === 'failed')).toHaveLength(1)
    expect(out.filter(r => r.status === 'ok')).toHaveLength(4)
  })
  it('never exceeds concurrency limit', async () => {
    let active = 0, max = 0
    const llm: LlmClient = { complete: vi.fn(async () => {
      active++; max = Math.max(max, active)
      await new Promise(r => setTimeout(r, 5)); active--
      return '{"q1": 5}'
    }) }
    await runSurvey(personas, survey, llm, { concurrency: 2 })
    expect(max).toBeLessThanOrEqual(2)
  })
})
