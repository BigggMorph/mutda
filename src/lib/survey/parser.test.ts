import { describe, it, expect } from 'vitest'
import { parsePersonaResponse } from './parser'
import type { Question } from './types'

const qs: Question[] = [
  { id: 'q1', type: 'likert', text: '', scale: { min: 1, max: 5 } },
  { id: 'q2', type: 'single', text: '', options: ['예', '아니오'] },
  { id: 'q3', type: 'multi', text: '', options: ['A', 'B', 'C'] },
  { id: 'q4', type: 'open', text: '' },
]

describe('parsePersonaResponse', () => {
  it('parses clean json with all valid answers', () => {
    const raw = '{"q1": 4, "q2": "예", "q3": ["A","C"], "q4": "이유"}'
    const r = parsePersonaResponse(raw, qs)
    expect(r.valid).toBe(true)
    expect(r.answers).toEqual({ q1: 4, q2: '예', q3: ['A', 'C'], q4: '이유' })
  })
  it('strips ```json code fences', () => {
    const raw = '```json\n{"q1":3,"q2":"아니오","q3":[],"q4":"x"}\n```'
    expect(parsePersonaResponse(raw, qs).valid).toBe(true)
  })
  it('flags likert out of range as invalid', () => {
    const r = parsePersonaResponse('{"q1": 9, "q2":"예","q3":[],"q4":"x"}', qs)
    expect(r.valid).toBe(false)
    expect(r.errors.some(e => e.includes('q1'))).toBe(true)
  })
  it('flags single not in options', () => {
    const r = parsePersonaResponse('{"q1":3,"q2":"몰라","q3":[],"q4":"x"}', qs)
    expect(r.valid).toBe(false)
  })
  it('returns valid:false on malformed json', () => {
    expect(parsePersonaResponse('not json', qs).valid).toBe(false)
  })
})
