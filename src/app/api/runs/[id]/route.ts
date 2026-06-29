import { NextRequest, NextResponse } from 'next/server'
import { getStore } from '@/lib/db/store'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const data = await getStore().loadReport(id)
  if (!data) return NextResponse.json({ error: 'not found' }, { status: 404 })
  return NextResponse.json(data)
}

// 이름변경({title}) 또는 복원({restore:true})
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await req.json().catch(() => ({}))
  const store = getStore()
  if (body.restore === true) await store.restoreRun(id)
  if (typeof body.title === 'string' && body.title.trim()) await store.renameRun(id, body.title.trim())
  return NextResponse.json({ ok: true })
}

// 소프트 삭제(휴지통). ?permanent=1 이면 영구 삭제(응답/인사이트까지 정리)
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const permanent = new URL(req.url).searchParams.get('permanent') === '1'
  const store = getStore()
  if (permanent) await store.deleteRunPermanently(id)
  else await store.softDeleteRun(id)
  return NextResponse.json({ ok: true })
}
