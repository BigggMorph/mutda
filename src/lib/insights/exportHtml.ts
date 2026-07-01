import type { Question } from '../survey/types'
import type { Insights } from './synthesize'
import { MODEL_ID_TO_LABEL } from '../llm/models'

interface ReportData extends Insights {
  run: { title: string; hypothesis: string; model: string; questions: Question[] }
  distributions: Record<string, Record<string, number>>
  validCount: number; totalCount: number
}

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

function distTable(label: string, dist: Record<string, number>): string {
  const rows = Object.keys(dist).sort().map(k => `<tr><td>${esc(k)}</td><td>${dist[k]}</td></tr>`).join('')
  return `<h3>${esc(label)}</h3><table><tr><th>응답</th><th>수</th></tr>${rows}</table>`
}

export function renderReportHtml(data: ReportData): string {
  const qText = (id: string) => data.run.questions.find(q => q.id === id)?.text ?? id
  const dists = Object.entries(data.distributions).map(([id, d]) => distTable(qText(id), d)).join('')
  const themes = data.themes.map(t => `<li><b>${esc(t.theme)}</b> (${t.frequency}) — ${esc(t.summary)}</li>`).join('')
  const quotes = data.quotes.map(q => `<li><i>"${esc(q.quote)}"</i> — ${esc(q.theme)}</li>`).join('')
  const counters = data.counterarguments.map(c =>
    `<div><b>${esc(c.point)}</b><ul>${c.quotes.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">
<title>${esc(data.run.title)}</title>
<style>body{font-family:-apple-system,"Apple SD Gothic Neo",sans-serif;max-width:820px;margin:40px auto;padding:0 16px;line-height:1.7}
table{border-collapse:collapse;margin:8px 0}td,th{border:1px solid #ccc;padding:4px 10px}
.warn{background:#fff7e6;border-left:4px solid #f0a500;padding:8px 12px;color:#8a5a00}
footer{color:#888;font-size:.8rem;margin-top:40px}</style></head><body>
<h1>${esc(data.run.title)}</h1>
<p>가설: ${esc(data.run.hypothesis)}</p>
<div class="warn">합성 데이터 · 방향성 탐색용 · 절대수치 신뢰 금지</div>
<p>유효 응답 ${data.validCount}/${data.totalCount} · 실행 모델: ${esc(MODEL_ID_TO_LABEL[data.run.model] ?? data.run.model)}</p>
<h2>① 응답 분포</h2>${dists}
<h2>② 테마·인사이트</h2><ul>${themes}</ul>
<h2>③ 대표 인용</h2><ul>${quotes}</ul>
<h2>④ 반론·반대 의견</h2>${counters}
<footer>Persona data: NVIDIA Nemotron-Personas-Korea (CC BY 4.0)</footer>
</body></html>`
}
