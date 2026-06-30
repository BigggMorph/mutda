import Anthropic from '@anthropic-ai/sdk'
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { MODELS } from './models'

export interface LlmClient {
  complete(args: { system: string; user: string; model?: string; temperature?: number }): Promise<string>
}

export class AnthropicClient implements LlmClient {
  private client: Anthropic
  constructor(apiKey = process.env.ANTHROPIC_API_KEY!) {
    this.client = new Anthropic({ apiKey })
  }
  async complete({ system, user, model = MODELS.default, temperature = 0.8 }: {
    system: string; user: string; model?: string; temperature?: number
  }): Promise<string> {
    const res = await this.client.messages.create({
      model, max_tokens: 1024, temperature, system,
      messages: [{ role: 'user', content: user }],
    })
    const block = res.content.find(b => b.type === 'text')
    return block && block.type === 'text' ? block.text : ''
  }
}

// 계획 보강: claude -p (Claude Code CLI)를 LLM 백엔드로 사용 — ANTHROPIC_API_KEY 없이
// 노아님의 Claude Code 구독 인증을 그대로 활용. 로컬 도그푸딩용.
// --output-format json 결과 envelope의 .result 필드를 추출한다.
export function parseCliResult(stdout: string): string {
  try {
    const json = JSON.parse(stdout)
    if (typeof json.result === 'string') return json.result
    if (typeof json.text === 'string') return json.text
    return ''
  } catch {
    return stdout.trim()
  }
}

// claude 실행파일 경로 결정. 빈 문자열/공백(.env 의 `CLAUDE_CLI_PATH=`)도 '미설정'으로 보고
// 기본 'claude'로 폴백한다 — ?? 는 빈 문자열을 통과시켜 spawn('')으로 전건 실패하던 버그를 막는다.
export function resolveCliBin(bin: string | undefined, env: Record<string, string | undefined> = process.env): string {
  return bin?.trim() || env.CLAUDE_CLI_PATH?.trim() || 'claude'
}

export class ClaudeCliClient implements LlmClient {
  private bin: string
  constructor(opts: { bin?: string } = {}) {
    this.bin = resolveCliBin(opts.bin)
  }
  // temperature는 CLI가 노출하지 않아 무시된다(다양성은 페르소나 서술로 확보).
  complete({ system, user, model = MODELS.default }: {
    system: string; user: string; model?: string; temperature?: number
  }): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      // tmpdir에서 실행 + --strict-mcp-config 로 프로젝트 CLAUDE.md/MCP 컨텍스트 격리(빠르고 깨끗한 1턴 완성).
      const args = ['-p', '--system-prompt', system, '--model', model, '--output-format', 'json', '--strict-mcp-config']
      const child = spawn(this.bin, args, { cwd: tmpdir(), stdio: ['pipe', 'pipe', 'pipe'] })
      let out = '', err = ''
      child.stdout.on('data', d => { out += d })
      child.stderr.on('data', d => { err += d })
      child.on('error', reject)
      child.on('close', code => {
        if (code !== 0) reject(new Error(`claude cli exited ${code}: ${err.slice(0, 500)}`))
        else resolve(parseCliResult(out))
      })
      child.stdin.write(user)
      child.stdin.end()
    })
  }
}

export function chooseBackend(env: Record<string, string | undefined>): 'cli' | 'api' {
  if (env.LLM_BACKEND === 'cli' || env.LLM_BACKEND === 'api') return env.LLM_BACKEND
  return env.ANTHROPIC_API_KEY ? 'api' : 'cli'
}

export function createLlmClient(): LlmClient {
  return chooseBackend(process.env) === 'cli' ? new ClaudeCliClient() : new AnthropicClient()
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

export function withRetry(client: LlmClient, retries: number): LlmClient {
  return {
    async complete(args) {
      let lastErr: unknown
      for (let attempt = 0; attempt <= retries; attempt++) {
        try { return await client.complete(args) }
        catch (e) { lastErr = e; if (attempt < retries) await sleep(250 * 2 ** attempt) }
      }
      throw lastErr
    },
  }
}
