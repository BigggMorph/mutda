import Report from '@/app/components/Report'

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const base = process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'
  const data = await fetch(`${base}/api/runs/${id}`, { cache: 'no-store' }).then(r => r.json())
  if (data.error) return <div className="p-6">리포트를 찾을 수 없습니다.</div>
  return <Report data={{ ...data, run: { ...data.run, id } }} />
}
