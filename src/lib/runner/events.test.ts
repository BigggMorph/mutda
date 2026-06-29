import { describe, it, expect } from 'vitest'
import { parseNdjson, phaseLabel, overallPercent } from './events'

describe('parseNdjson', () => {
  it('parses complete lines and keeps trailing partial as rest', () => {
    const { events, rest } = parseNdjson('{"type":"progress","phase":"sampling"}\n{"type":"progress","phase":"surv')
    expect(events).toEqual([{ type: 'progress', phase: 'sampling' }])
    expect(rest).toBe('{"type":"progress","phase":"surv')
  })
  it('skips blank and unparseable lines', () => {
    const { events } = parseNdjson('\n  \nnot json\n{"type":"done","runId":"r1"}\n')
    expect(events).toEqual([{ type: 'done', runId: 'r1' }])
  })
})

describe('phaseLabel', () => {
  it('labels each phase, with count for surveying', () => {
    expect(phaseLabel('sampling')).toBe('페르소나 표집')
    expect(phaseLabel('surveying', 23, 50)).toBe('응답 수집 23/50')
    expect(phaseLabel('surveying')).toBe('응답 수집')
    expect(phaseLabel('synthesizing')).toBe('인사이트 합성')
    expect(phaseLabel('saving')).toBe('저장')
  })
})

describe('overallPercent', () => {
  it('increases monotonically across phases', () => {
    expect(overallPercent('sampling')).toBe(5)
    expect(overallPercent('surveying', 0, 50)).toBe(5)
    expect(overallPercent('surveying', 25, 50)).toBe(45)
    expect(overallPercent('surveying', 50, 50)).toBe(85)
    expect(overallPercent('synthesizing')).toBe(90)
    expect(overallPercent('saving')).toBe(97)
    expect(overallPercent('done')).toBe(100)
  })
})
