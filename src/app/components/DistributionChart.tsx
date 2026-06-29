'use client'
import { Bar } from 'react-chartjs-2'
import { Chart, BarElement, CategoryScale, LinearScale, Tooltip } from 'chart.js'
Chart.register(BarElement, CategoryScale, LinearScale, Tooltip)

export function toChartData(dist: Record<string, number>): { labels: string[]; values: number[] } {
  const labels = Object.keys(dist).sort()
  return { labels, values: labels.map(l => dist[l]) }
}

export default function DistributionChart({ dist }: { dist: Record<string, number> }) {
  const { labels, values } = toChartData(dist)
  return <Bar data={{ labels, datasets: [{ data: values, backgroundColor: '#6ea8fe' }] }}
    options={{ plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }} />
}
