import { NextRequest, NextResponse } from 'next/server'
import { serverClient } from '@/lib/supabase/server'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const db = serverClient()
  const { data: run } = await db.from('runs').select('*').eq('id', id).single()
  if (!run) return NextResponse.json({ error: 'not found' }, { status: 404 })
  const { data: ins } = await db.from('run_insights').select('*').eq('run_id', id).single()
  const { count: totalCount } = await db.from('responses').select('*', { count: 'exact', head: true }).eq('run_id', id)
  const { count: validCount } = await db.from('responses')
    .select('*', { count: 'exact', head: true }).eq('run_id', id).eq('status', 'ok')
  return NextResponse.json({
    run, distributions: ins?.distributions ?? {}, themes: ins?.themes ?? [],
    quotes: ins?.quotes ?? [], counterarguments: ins?.counterarguments ?? [],
    validCount: validCount ?? 0, totalCount: totalCount ?? 0,
  })
}
