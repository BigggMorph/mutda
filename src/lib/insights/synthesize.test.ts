import { describe, it, expect, vi } from 'vitest'
import { synthesizeInsights } from './synthesize'
import type { LlmClient } from '../llm/client'
import type { Survey, PersonaResponse } from '../survey/types'

const survey: Survey = {
  title: 't', hypothesis: '부모 자서전에 선결제 의향이 있다', productContext: 'c',
  questions: [{ id: 'q4', type: 'open', text: '이유는?' }],
}
const responses: PersonaResponse[] = [
  { personaId: 'a', status: 'ok', rawText: '', answers: { q4: '부모님 살아계실 때 남기고 싶다' } },
  { personaId: 'b', status: 'ok', rawText: '', answers: { q4: '비용이 비싸 부담된다' } },
]

describe('synthesizeInsights', () => {
  it('passes open answers to llm and returns parsed insights', async () => {
    const payload = JSON.stringify({
      themes: [{ theme: '기념·상실', frequency: 1, summary: '...' }],
      quotes: [{ theme: '기념·상실', quote: '부모님 살아계실 때', personaId: 'a' }],
      counterarguments: [{ point: '가격 부담', quotes: ['비싸 부담된다'] }],
    })
    const llm: LlmClient = { complete: vi.fn(async ({ user }) => {
      expect(user).toContain('부모 자서전에 선결제') // 가설 포함
      expect(user).toContain('비용이 비싸')           // 응답 포함
      expect(user).toContain('counterarguments 판정에만') // 지시 분리 고정
      return payload
    }) }
    const out = await synthesizeInsights(survey, responses, llm)
    expect(out.themes[0].theme).toBe('기념·상실')
    expect(out.counterarguments[0].point).toBe('가격 부담')
  })
  it('returns empty structure when llm output is unparseable', async () => {
    const llm: LlmClient = { complete: vi.fn(async () => 'not json') }
    const out = await synthesizeInsights(survey, responses, llm)
    expect(out).toEqual({ themes: [], quotes: [], counterarguments: [] })
  })
})
