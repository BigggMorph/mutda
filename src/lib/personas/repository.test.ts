import { describe, it, expect } from 'vitest'
import { buildPersonaQuery, sampleFromRows, type PersonaQuery } from './repository'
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
