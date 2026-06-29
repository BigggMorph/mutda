import Report from '@/app/components/Report'
import { serverClient } from '@/lib/supabase/server'
import { loadReportData } from '@/lib/insights/report'

export const dynamic = 'force-dynamic'

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const data = await loadReportData(serverClient(), id)
  if (!data) return <div className="p-6">리포트를 찾을 수 없습니다.</div>
  return <Report data={data} />
}
