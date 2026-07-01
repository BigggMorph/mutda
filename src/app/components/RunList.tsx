'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { RunSummary } from '@/lib/db/store'
import { MODEL_ID_TO_LABEL } from '@/lib/llm/models'
import { formatDate, matchesQuery } from '@/lib/format'

export default function RunList({ runs, trash }: { runs: RunSummary[]; trash: boolean }) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const filtered = runs.filter(r => matchesQuery(r, q))

  async function act(id: string, run: () => Promise<unknown>) {
    setBusyId(id)
    try { await run() } finally { setBusyId(null); router.refresh() }
  }
  const rename = (id: string, title: string) => act(id, () =>
    fetch(`/api/runs/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title }) }))
  const softDelete = (id: string) => act(id, () => fetch(`/api/runs/${id}`, { method: 'DELETE' }))
  const restore = (id: string) => act(id, () =>
    fetch(`/api/runs/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ restore: true }) }))
  const purge = (id: string) => act(id, () => fetch(`/api/runs/${id}?permanent=1`, { method: 'DELETE' }))

  const commitRename = (id: string) => { if (editTitle.trim()) rename(id, editTitle.trim()); setEditingId(null) }
  const tabCls = (active: boolean) => `px-3 py-1.5 text-sm rounded-lg ${active ? 'bg-slate-900 text-white' : 'text-gray-600 hover:bg-gray-100'}`
  const linkBtn = 'text-xs text-gray-500 hover:text-slate-900 disabled:opacity-40'

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-3xl mx-auto px-6 py-10 space-y-6">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">조사 히스토리</h1>
          <Link href="/" className="text-sm font-medium bg-slate-900 text-white px-3 py-2 rounded-lg hover:bg-slate-800">+ 새 서베이</Link>
        </header>

        <div className="flex items-center gap-2">
          <Link href="/runs" className={tabCls(!trash)}>전체</Link>
          <Link href="/runs?trash=1" className={tabCls(trash)}>휴지통</Link>
        </div>

        <input
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:border-slate-400"
          placeholder="제목·가설 검색" value={q} onChange={e => setQ(e.target.value)} />

        {filtered.length === 0 ? (
          <p className="py-12 text-center text-sm text-gray-500">
            {trash ? '휴지통이 비어 있어요.' : runs.length === 0 ? '아직 조사가 없어요. “+ 새 서베이”로 시작하세요.' : '검색 결과가 없어요.'}
          </p>
        ) : (
          <ul className="space-y-3">
            {filtered.map(r => (
              <li key={r.id} className="rounded-lg border border-gray-200 bg-white p-4">
                {editingId === r.id ? (
                  <div className="flex items-center gap-2">
                    <input autoFocus value={editTitle} onChange={e => setEditTitle(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') commitRename(r.id); if (e.key === 'Escape') setEditingId(null) }}
                      className="flex-1 rounded border border-gray-300 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400" />
                    <button className="text-xs font-medium text-slate-700 hover:text-slate-900" onClick={() => commitRename(r.id)}>저장</button>
                    <button className="text-xs text-gray-400 hover:text-gray-600" onClick={() => setEditingId(null)}>취소</button>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/runs/${r.id}`} className="font-medium text-gray-900 hover:underline">{r.title || '(제목 없음)'}</Link>
                      {r.hypothesis && <p className="truncate text-sm text-gray-500">{r.hypothesis}</p>}
                      <p className="mt-1 text-xs text-gray-400">{r.personaCount}명 · {MODEL_ID_TO_LABEL[r.model] ?? r.model} · {r.status} · {formatDate(r.createdAt)}</p>
                    </div>
                    <div className="flex shrink-0 gap-3 pt-0.5">
                      {trash ? (
                        <>
                          <button className={linkBtn} disabled={busyId === r.id} onClick={() => restore(r.id)}>복원</button>
                          <button className="text-xs text-red-500 hover:text-red-700 disabled:opacity-40" disabled={busyId === r.id}
                            onClick={() => { if (confirm('영구 삭제할까요? 되돌릴 수 없습니다.')) purge(r.id) }}>영구삭제</button>
                        </>
                      ) : (
                        <>
                          <button className={linkBtn} onClick={() => { setEditingId(r.id); setEditTitle(r.title) }}>이름변경</button>
                          <button className="text-xs text-gray-400 hover:text-red-600 disabled:opacity-40" disabled={busyId === r.id}
                            onClick={() => { if (confirm('휴지통으로 보낼까요?')) softDelete(r.id) }}>삭제</button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        <footer className="pt-6 text-xs text-gray-400">Persona data: NVIDIA Nemotron-Personas-Korea (CC BY 4.0)</footer>
      </div>
    </div>
  )
}
