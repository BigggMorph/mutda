import { describe, it, expect } from 'vitest'
import { MODELS } from '../lib/llm/models'

describe('scaffold', () => {
  it('exposes default model id', () => {
    expect(MODELS.default).toBe('claude-haiku-4-5')
  })
})
