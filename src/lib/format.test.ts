import { describe, it, expect } from 'vitest'
import { formatDate, matchesQuery } from './format'
import type { RunSummary } from './db/store'

describe('formatDate', () => {
  it('formats an ISO string to YYYY-MM-DD HH:MM', () => {
    expect(formatDate('2026-06-29T07:31:00.000Z')).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/)
  })
  it('passes through invalid input and empty', () => {
    expect(formatDate('not a date')).toBe('not a date')
    expect(formatDate('')).toBe('')
  })
})

const run = (over: Partial<RunSummary>): RunSummary => ({
  id: 'r', title: '부모 자서전', hypothesis: '선결제 의향', model: 'claude-haiku-4-5', personaCount: 50,
  status: 'done', createdAt: '2026-06-29T07:31:00Z', deletedAt: null, ...over,
})

describe('matchesQuery', () => {
  it('matches title or hypothesis case-insensitively; empty matches all', () => {
    expect(matchesQuery(run({}), '')).toBe(true)
    expect(matchesQuery(run({}), '자서전')).toBe(true)
    expect(matchesQuery(run({}), '선결제')).toBe(true)
    expect(matchesQuery(run({ title: 'Eeo Survey' }), 'eeo')).toBe(true)
    expect(matchesQuery(run({}), '없는단어')).toBe(false)
  })
})
