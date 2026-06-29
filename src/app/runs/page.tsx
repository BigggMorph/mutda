import { getStore } from '@/lib/db/store'
import RunList from '@/app/components/RunList'

export const dynamic = 'force-dynamic'

export default async function RunsPage({ searchParams }: { searchParams: Promise<{ trash?: string }> }) {
  const { trash } = await searchParams
  const trashOnly = trash === '1'
  const runs = await getStore().listRuns({ trashOnly })
  return <RunList runs={runs} trash={trashOnly} />
}
