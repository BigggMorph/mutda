import type { RunSummary } from './db/store'

// ISO 문자열을 'YYYY-MM-DD HH:MM'(로컬 시각)으로. 잘못된/빈 입력은 그대로 돌려준다.
export function formatDate(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

// 제목+가설에 대한 대소문자 무시 부분일치. 빈 질의는 전부 통과.
export function matchesQuery(run: RunSummary, q: string): boolean {
  const s = q.trim().toLowerCase()
  if (!s) return true
  return `${run.title} ${run.hypothesis}`.toLowerCase().includes(s)
}
