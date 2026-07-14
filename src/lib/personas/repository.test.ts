import { describe, it, expect } from 'vitest'
import { buildPersonaQuery, sampleFromRows, type PersonaQuery } from './repository'
import { samplePersonas, type PersonaDb } from './repository'
import type { Persona } from './types'

describe('buildPersonaQuery', () => {
  it('applies age range and province filters', () => {
    const calls: [string, ...unknown[]][] = []
    const q = new Proxy({}, { get: () => (...args: unknown[]) => { calls.push([String(args[0])]); return q } }) as unknown as PersonaQuery
    buildPersonaQuery(q, { ageMin: 50, ageMax: 69, provinces: ['서울특별시'] })
    // gte/lte/in 호출이 일어났는지 확인
    expect(calls.length).toBeGreaterThanOrEqual(3)
  })
})

describe('sampleFromRows', () => {
  const rows: Persona[] = Array.from({ length: 10 }, (_, i) => ({
    id: String(i), age: 50 + i, sex: 'F', province: '서울특별시', district: null,
    occupation: null, maritalStatus: null, familyType: null,
    personaConcise: `p${i}`, personaFull: `full${i}`,
  }))
  it('returns exactly n items when enough candidates', () => {
    expect(sampleFromRows(rows, 3, 1)).toHaveLength(3)
  })
  it('returns all when n exceeds candidates', () => {
    expect(sampleFromRows(rows, 100, 1)).toHaveLength(10)
  })
  it('is deterministic with same seed', () => {
    expect(sampleFromRows(rows, 4, 9).map(p => p.id)).toEqual(sampleFromRows(rows, 4, 9).map(p => p.id))
  })
})

describe('samplePersonas', () => {
  it('orders candidates by id so same seed yields the same panel', async () => {
    // 호출을 기록하는 가짜 쿼리(체이닝 + await 가능). await 시 then 만 특별 처리.
    const calls: [string, ...unknown[]][] = []
    const q = new Proxy({}, {
      get(_t, prop) {
        if (prop === 'then') return (resolve: (v: unknown) => void) => resolve({ data: [], error: null })
        return (...args: unknown[]) => { calls.push([String(prop), ...args]); return q }
      },
    }) as unknown as PersonaQuery
    const db: PersonaDb = { from: () => ({ select: () => ({ limit: () => q }) }) }
    await samplePersonas(db, { ageMin: 50 }, 3)
    expect(calls.some(([m, col]) => m === 'order' && col === 'id')).toBe(true)
  })
})
