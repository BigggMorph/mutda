import { describe, it, expect } from 'vitest'
import { renderReportHtml } from './exportHtml'

describe('renderReportHtml', () => {
  const data = {
    run: { title: '자서전 수요', hypothesis: 'h', model: 'claude-sonnet-5', questions: [{ id: 'q1', type: 'single', text: '구매?', options: ['예','아니오'] }] },
    distributions: { q1: { '예': 7, '아니오': 3 } },
    themes: [{ theme: '기념', frequency: 2, summary: 's' }],
    quotes: [{ theme: '기념', quote: '인용문', personaId: 'a' }],
    counterarguments: [{ point: '가격', quotes: ['비싸다'] }],
    validCount: 10, totalCount: 10,
  }
  it('is self-contained and includes guardrail, data, and source attribution', () => {
    const html = renderReportHtml(data as unknown as Parameters<typeof renderReportHtml>[0])
    expect(html).toContain('<!DOCTYPE html>')
    expect(html).not.toContain('http://')   // 외부 의존 없음
    expect(html).not.toContain('https://')
    expect(html).toContain('절대수치 신뢰 금지')
    expect(html).toContain('CC BY 4.0')
    expect(html).toContain('인용문')
    expect(html).toContain('구매?')
    expect(html).toContain('정밀 분석')   // 실행 모델 라벨(claude-sonnet-5 → 정밀 분석)
  })
})
