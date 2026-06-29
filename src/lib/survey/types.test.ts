import { describe, it, expect } from 'vitest'
import { isChoiceQuestion } from './types'

describe('isChoiceQuestion', () => {
  it('true for likert/single/multi, false for open', () => {
    expect(isChoiceQuestion({ id: 'q', type: 'likert', text: 't', scale: { min: 1, max: 5 } })).toBe(true)
    expect(isChoiceQuestion({ id: 'q', type: 'open', text: 't' })).toBe(false)
  })
})
