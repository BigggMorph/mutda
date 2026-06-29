import { describe, it, expect } from 'vitest'
import { computeDistribution } from './distribution'
import type { Question, PersonaResponse } from '../survey/types'

const qs: Question[] = [
  { id: 'q1', type: 'likert', text: '', scale: { min: 1, max: 5 } },
  { id: 'q2', type: 'single', text: '', options: ['예', '아니오'] },
  { id: 'q3', type: 'multi', text: '', options: ['A', 'B'] },
  { id: 'q4', type: 'open', text: '' },
]
const res: PersonaResponse[] = [
  { personaId: 'a', status: 'ok', rawText: '', answers: { q1: 4, q2: '예', q3: ['A', 'B'], q4: 'x' } },
  { personaId: 'b', status: 'ok', rawText: '', answers: { q1: 4, q2: '아니오', q3: ['A'], q4: 'y' } },
  { personaId: 'c', status: 'failed', rawText: '', answers: {} },
]

describe('computeDistribution', () => {
  it('counts likert scores and choice options, ignores failed and open', () => {
    const d = computeDistribution(qs, res)
    expect(d.q1).toEqual({ '4': 2 })
    expect(d.q2).toEqual({ '예': 1, '아니오': 1 })
    expect(d.q3).toEqual({ A: 2, B: 1 })
    expect(d.q4).toBeUndefined()
  })
})
