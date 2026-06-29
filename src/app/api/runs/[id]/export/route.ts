import { NextRequest, NextResponse } from 'next/server'
import { serverClient } from '@/lib/supabase/server'
import { loadReportData } from '@/lib/insights/report'
import { renderReportHtml } from '@/lib/insights/exportHtml'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const data = await loadReportData(serverClient(), id)
  if (!data) return NextResponse.json({ error: 'not found' }, { status: 404 })
  const html = renderReportHtml(data)
  return new NextResponse(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
}
