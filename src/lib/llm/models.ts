export const MODELS = {
  default: 'claude-haiku-4-5', // Haiku 4.5 — 최신 Haiku. smoke test가 이 값을 assert하므로 변경 금지
  sonnet: 'claude-sonnet-5',
  opus: 'claude-opus-4-8',
} as const

export type ModelKey = keyof typeof MODELS

// Record<ModelKey,...> → 키 누락 시 컴파일 에러 (드롭다운/모델 목록 항상 동기화)
export const MODEL_META: Record<ModelKey, { label: string; hint: string }> = {
  default: { label: '빠른 탐색 (기본)', hint: '저렴하고 빠름 · 대량 응답에 적합 (Haiku)' },
  sonnet: { label: '정밀 분석', hint: '응답·종합 품질 높음 · 느리고 비쌈 (Sonnet)' },
  opus: { label: '최고 품질', hint: '가장 깊은 분석 · 가장 느리고 비쌈 (Opus)' },
}

// 드롭다운 옵션 (삽입 순서 = default, sonnet, opus)
export const MODEL_OPTIONS = (Object.keys(MODELS) as ModelKey[])
  .map(k => ({ value: k, label: MODEL_META[k].label, hint: MODEL_META[k].hint }))

// 저장된 raw id → 친화적 라벨 (리포트/히스토리 표시용). 목록에서 사라진 옛 id는 raw로 폴백.
export const MODEL_ID_TO_LABEL: Record<string, string> =
  Object.fromEntries((Object.keys(MODELS) as ModelKey[]).map(k => [MODELS[k], MODEL_META[k].label]))
