import { describe, it, expect, vi } from 'vitest'
import { withRetry, parseCliResult, chooseBackend, type LlmClient } from './client'

describe('withRetry', () => {
  it('retries on failure then succeeds', async () => {
    let calls = 0
    const flaky: LlmClient = {
      complete: vi.fn(async () => { calls++; if (calls < 2) throw new Error('boom'); return 'ok' }),
    }
    const wrapped = withRetry(flaky, 2)
    await expect(wrapped.complete({ system: 's', user: 'u' })).resolves.toBe('ok')
    expect(calls).toBe(2)
  })
  it('throws after exhausting retries', async () => {
    const dead: LlmClient = { complete: vi.fn(async () => { throw new Error('boom') }) }
    await expect(withRetry(dead, 1).complete({ system: 's', user: 'u' })).rejects.toThrow('boom')
  })
})

// 추가(계획 보강): claude -p --output-format json 결과 파싱
describe('parseCliResult', () => {
  it('extracts .result from claude -p json envelope', () => {
    const stdout = JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: '{"q1": 4}' })
    expect(parseCliResult(stdout)).toBe('{"q1": 4}')
  })
  it('falls back to raw text when stdout is not json', () => {
    expect(parseCliResult('  plain text  ')).toBe('plain text')
  })
})

// 추가(계획 보강): 백엔드 선택 로직
describe('chooseBackend', () => {
  it('respects explicit LLM_BACKEND', () => {
    expect(chooseBackend({ LLM_BACKEND: 'cli', ANTHROPIC_API_KEY: 'x' })).toBe('cli')
    expect(chooseBackend({ LLM_BACKEND: 'api' })).toBe('api')
  })
  it('defaults to api when key present, cli otherwise', () => {
    expect(chooseBackend({ ANTHROPIC_API_KEY: 'x' })).toBe('api')
    expect(chooseBackend({})).toBe('cli')
  })
})
