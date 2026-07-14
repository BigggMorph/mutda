import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { sampleFromRows } from '../personas/repository'
import type { DataStore, RunInput, ReportData, Distributions, RunSummary, ListRunsOptions } from './store'
import type { Persona, SegmentFilter } from '../personas/types'
import type { PersonaResponse } from '../survey/types'
import type { Insights } from '../insights/synthesize'

// jsonb→TEXT(JSON 문자열), uuid→TEXT, timestamptz→TEXT(ISO). 컬럼은 Postgres 스키마와 동일 구성.
export const SQLITE_SCHEMA = `
create table if not exists personas (
  id text primary key, age integer not null, sex text not null, marital_status text, family_type text,
  housing_type text, education_level text, occupation text, province text not null, district text,
  persona_concise text not null, persona_full text not null
);
create index if not exists personas_age_idx on personas(age);
create index if not exists personas_province_idx on personas(province);
create table if not exists runs (
  id text primary key, title text not null, hypothesis text not null default '',
  product_context text not null default '', model text not null, segment text not null,
  questions text not null, persona_count integer not null, status text not null default 'running',
  created_at text not null, deleted_at text
);
create table if not exists responses (
  id text primary key, run_id text not null, persona_id text not null,
  answers text, raw_text text, status text not null
);
create index if not exists responses_run_idx on responses(run_id);
create table if not exists run_insights (
  run_id text primary key, distributions text not null, themes text not null,
  quotes text not null, counterarguments text not null
);
`

function nowIso(): string {
  // 서버 런타임(워크플로 아님)이라 Date 사용 가능.
  return new Date().toISOString()
}

export class SqliteStore implements DataStore {
  private db: DatabaseSync
  constructor(path = process.env.SQLITE_PATH || 'mutda.db') {
    this.db = new DatabaseSync(path)
    this.db.exec(SQLITE_SCHEMA)
    this.ensureColumn('runs', 'deleted_at', 'text')   // 기존 로컬 DB 대비 방어적 마이그레이션
  }

  private ensureColumn(table: string, col: string, type: string) {
    const cols = this.db.prepare(`pragma table_info(${table})`).all() as { name: string }[]
    if (!cols.some(c => c.name === col)) this.db.exec(`alter table ${table} add column ${col} ${type}`)
  }

  async samplePersonas(filter: SegmentFilter, n: number, seed = 42): Promise<Persona[]> {
    const where: string[] = []
    const args: (string | number)[] = []
    if (filter.ageMin != null) { where.push('age >= ?'); args.push(filter.ageMin) }
    if (filter.ageMax != null) { where.push('age <= ?'); args.push(filter.ageMax) }
    if (filter.sex) { where.push('sex = ?'); args.push(filter.sex) }
    if (filter.provinces?.length) { where.push(`province in (${filter.provinces.map(() => '?').join(',')})`); args.push(...filter.provinces) }
    if (filter.occupations?.length) { where.push(`occupation in (${filter.occupations.map(() => '?').join(',')})`); args.push(...filter.occupations) }
    if (filter.maritalStatuses?.length) { where.push(`marital_status in (${filter.maritalStatuses.map(() => '?').join(',')})`); args.push(...filter.maritalStatuses) }
    const sql = `select id, age, sex, province, district, occupation, marital_status, family_type, persona_concise, persona_full
      from personas ${where.length ? 'where ' + where.join(' and ') : ''} order by id limit 2000`
    const rows = this.db.prepare(sql).all(...args) as Record<string, unknown>[]
    const mapped: Persona[] = rows.map(r => ({
      id: r.id as string, age: r.age as number, sex: r.sex as string, province: r.province as string,
      district: (r.district as string) ?? null, occupation: (r.occupation as string) ?? null,
      maritalStatus: (r.marital_status as string) ?? null, familyType: (r.family_type as string) ?? null,
      personaConcise: r.persona_concise as string, personaFull: r.persona_full as string,
    }))
    return sampleFromRows(mapped, n, seed)
  }

  async createRun(r: RunInput): Promise<string> {
    const id = randomUUID()
    this.db.prepare(`insert into runs
      (id, title, hypothesis, product_context, model, segment, questions, persona_count, status, created_at)
      values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, r.title, r.hypothesis, r.productContext, r.model,
        JSON.stringify(r.segment), JSON.stringify(r.questions), r.personaCount, r.status, nowIso())
    return id
  }

  async saveResponses(runId: string, responses: PersonaResponse[]): Promise<void> {
    const stmt = this.db.prepare(`insert into responses (id, run_id, persona_id, answers, raw_text, status) values (?, ?, ?, ?, ?, ?)`)
    for (const r of responses) stmt.run(randomUUID(), runId, r.personaId, JSON.stringify(r.answers), r.rawText, r.status)
  }

  async saveInsights(runId: string, distributions: Distributions, insights: Insights): Promise<void> {
    this.db.prepare(`insert into run_insights (run_id, distributions, themes, quotes, counterarguments) values (?, ?, ?, ?, ?)`)
      .run(runId, JSON.stringify(distributions), JSON.stringify(insights.themes),
        JSON.stringify(insights.quotes), JSON.stringify(insights.counterarguments))
  }

  async loadReport(id: string): Promise<ReportData | null> {
    const run = this.db.prepare('select * from runs where id = ?').get(id) as Record<string, unknown> | undefined
    if (!run) return null
    const ins = this.db.prepare('select * from run_insights where run_id = ?').get(id) as Record<string, string> | undefined
    const total = this.db.prepare('select count(*) as c from responses where run_id = ?').get(id) as { c: number }
    const valid = this.db.prepare("select count(*) as c from responses where run_id = ? and status = 'ok'").get(id) as { c: number }
    return {
      run: {
        id: run.id as string, title: run.title as string, hypothesis: run.hypothesis as string,
        model: run.model as string, questions: JSON.parse(run.questions as string),
      },
      distributions: ins ? JSON.parse(ins.distributions) : {},
      themes: ins ? JSON.parse(ins.themes) : [],
      quotes: ins ? JSON.parse(ins.quotes) : [],
      counterarguments: ins ? JSON.parse(ins.counterarguments) : [],
      validCount: valid?.c ?? 0, totalCount: total?.c ?? 0,
    }
  }

  async listRuns(opts: ListRunsOptions = {}): Promise<RunSummary[]> {
    const cond = opts.trashOnly ? 'deleted_at is not null' : 'deleted_at is null'
    const rows = this.db.prepare(
      `select id, title, hypothesis, model, persona_count, status, created_at, deleted_at
       from runs where ${cond} order by created_at desc limit ?`
    ).all(opts.limit ?? 200) as Record<string, unknown>[]
    return rows.map(r => ({
      id: r.id as string, title: r.title as string, hypothesis: r.hypothesis as string,
      model: r.model as string, personaCount: r.persona_count as number, status: r.status as string,
      createdAt: r.created_at as string, deletedAt: (r.deleted_at as string) ?? null,
    }))
  }

  async renameRun(id: string, title: string): Promise<void> {
    this.db.prepare('update runs set title = ? where id = ?').run(title, id)
  }

  async softDeleteRun(id: string): Promise<void> {
    this.db.prepare('update runs set deleted_at = ? where id = ?').run(nowIso(), id)
  }

  async restoreRun(id: string): Promise<void> {
    this.db.prepare('update runs set deleted_at = null where id = ?').run(id)
  }

  async deleteRunPermanently(id: string): Promise<void> {
    // SQLite엔 FK cascade가 없으므로 수동으로 자식부터 삭제
    this.db.prepare('delete from run_insights where run_id = ?').run(id)
    this.db.prepare('delete from responses where run_id = ?').run(id)
    this.db.prepare('delete from runs where id = ?').run(id)
  }
}
