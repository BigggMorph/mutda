import type { Persona, SegmentFilter } from './types'

// 결정적 의사난수 (mulberry32) — 시드 기반 셔플
function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function sampleFromRows<T>(rows: T[], n: number, seed: number): T[] {
  const arr = [...rows]
  const rand = rng(seed)
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr.slice(0, Math.min(n, arr.length))
}

// Supabase 쿼리 빌더에 필터 적용 (체이닝). 테스트에서는 가짜 쿼리 객체 주입.
export function buildPersonaQuery(query: any, f: SegmentFilter) {
  if (f.ageMin != null) query = query.gte('age', f.ageMin)
  if (f.ageMax != null) query = query.lte('age', f.ageMax)
  if (f.sex) query = query.eq('sex', f.sex)
  if (f.provinces?.length) query = query.in('province', f.provinces)
  if (f.occupations?.length) query = query.in('occupation', f.occupations)
  if (f.maritalStatuses?.length) query = query.in('marital_status', f.maritalStatuses)
  return query
}

function mapRow(r: any): Persona {
  return {
    id: r.id, age: r.age, sex: r.sex, province: r.province, district: r.district,
    occupation: r.occupation, maritalStatus: r.marital_status, familyType: r.family_type,
    personaConcise: r.persona_concise, personaFull: r.persona_full,
  }
}

export async function samplePersonas(db: any, filter: SegmentFilter, n: number, seed = 42): Promise<Persona[]> {
  // 후보를 넉넉히(최대 2000) 받아 메모리에서 결정적 샘플
  let q = db.from('personas').select(
    'id,age,sex,province,district,occupation,marital_status,family_type,persona_concise,persona_full'
  ).limit(2000)
  q = buildPersonaQuery(q, filter)
  const { data, error } = await q
  if (error) throw new Error(`persona query failed: ${error.message}`)
  return sampleFromRows((data ?? []).map(mapRow), n, seed)
}
