import { describe, it, expect } from 'vitest'
import { toChartData } from './DistributionChart'

describe('toChartData', () => {
  it('sorts labels and maps counts', () => {
    const { labels, values } = toChartData({ '아니오': 3, '예': 7 })
    expect(labels).toEqual(['아니오', '예'])
    expect(values).toEqual([3, 7])
  })
})
