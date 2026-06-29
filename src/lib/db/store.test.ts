// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chooseDbBackend } from './store'
import { SqliteStore } from './sqliteStore'

describe('chooseDbBackend', () => {
  it('honors explicit DB_BACKEND, else infers from SUPABASE_URL', () => {
    expect(chooseDbBackend({ DB_BACKEND: 'sqlite', SUPABASE_URL: 'x' })).toBe('sqlite')
    expect(chooseDbBackend({ DB_BACKEND: 'supabase' })).toBe('supabase')
    expect(chooseDbBackend({ SUPABASE_URL: 'https://x.supabase.co' })).toBe('supabase')
    expect(chooseDbBackend({})).toBe('sqlite')
  })
})

function seededStore(): SqliteStore {
  const path = join(tmpdir(), `mutda-test-${process.pid}-${Math.random().toString(36).slice(2)}.db`)
  const store = new SqliteStore(path)               // 생성자가 스키마 생성
  const raw = new DatabaseSync(path)                // 같은 파일에 페르소나 시드
  const ins = raw.prepare(`insert into personas
    (id,age,sex,marital_status,family_type,housing_type,education_level,occupation,province,district,persona_concise,persona_full)
    values (?,?,?,?,?,?,?,?,?,?,?,?)`)
  for (let i = 0; i < 10; i++) {
    ins.run(`p${i}`, 40 + i, i % 2 ? '남자' : '여자', null, null, null, null, null, '서울특별시', null, `c${i}`, `full ${i}`)
  }
  raw.close()
  return store
}

describe('SqliteStore round-trip', () => {
  it('samples by filter and round-trips run/responses/insights into a report', async () => {
    const store = seededStore()
    const sampled = await store.samplePersonas({ ageMin: 42, ageMax: 45 }, 2)
    expect(sampled).toHaveLength(2)
    expect(sampled.every(p => p.age >= 42 && p.age <= 45)).toBe(true)

    const runId = await store.createRun({
      title: 'T', hypothesis: 'H', productContext: 'C', model: 'm',
      segment: { ageMin: 42, ageMax: 45 },
      questions: [{ id: 'q1', type: 'likert', text: '?', scale: { min: 1, max: 5 } }],
      personaCount: 2, status: 'done',
    })
    expect(typeof runId).toBe('string')

    await store.saveResponses(runId, [
      { personaId: 'p2', answers: { q1: 4 }, rawText: '', status: 'ok' },
      { personaId: 'p3', answers: {}, rawText: '', status: 'failed' },
    ])
    await store.saveInsights(runId, { q1: { '4': 1 } },
      { themes: [{ theme: 't', frequency: 1, summary: 's' }], quotes: [], counterarguments: [] })

    const report = await store.loadReport(runId)
    expect(report).not.toBeNull()
    expect(report!.run.title).toBe('T')
    expect(report!.run.questions[0].id).toBe('q1')
    expect(report!.distributions.q1).toEqual({ '4': 1 })
    expect(report!.themes[0].theme).toBe('t')
    expect(report!.totalCount).toBe(2)
    expect(report!.validCount).toBe(1)
  })

  it('returns null for a missing run', async () => {
    expect(await seededStore().loadReport('nope')).toBeNull()
  })
})
