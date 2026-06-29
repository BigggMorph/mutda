export const MODELS = {
  default: 'claude-haiku-4-5',
  sonnet: 'claude-sonnet-4-6',
} as const

export type ModelKey = keyof typeof MODELS
