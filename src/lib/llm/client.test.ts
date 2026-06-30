import { describe, it, expect, vi } from 'vitest'
import { withRetry, parseCliResult, chooseBackend, resolveCliBin, type LlmClient } from './client'

// 회귀: .env 의 `CLAUDE_CLI_PATH=` (빈 문자열)이 spawn('')으로 전건 실패하던 버그
describe('resolveCliBin', () => {
  it('빈 문자열(.env `CLAUDE_CLI_PATH=`)은 미설정으로 보고 claude로 폴백', () => {
    expect(resolveCliBin(undefined, { CLAUDE_CLI_PATH: '' })).toBe('claude')
  })
  it('공백만 있어도 claude로 폴백', () => {
    expect(resolveCliBin(undefined, { CLAUDE_CLI_PATH: '   ' })).toBe('claude')
  })
  it('미설정이면 claude로 폴백', () => {
    expect(resolveCliBin(undefined, {})).toBe('claude')
  })
  it('실제 경로가 있으면 그 경로를 쓴다', () => {
    expect(resolveCliBin(undefined, { CLAUDE_CLI_PATH: '/opt/homebrew/bin/claude' })).toBe('/opt/homebrew/bin/claude')
  })
  it('명시적 bin 옵션이 최우선', () => {
    expect(resolveCliBin('/custom/claude', { CLAUDE_CLI_PATH: '/env/claude' })).toBe('/custom/claude')
  })
})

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
