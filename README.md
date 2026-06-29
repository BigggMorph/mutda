# Mutda (묻다)

NVIDIA **Nemotron-Personas-Korea** 합성 페르소나를 패널로 배치 서베이를 돌려
**분포 · 테마 · 대표 인용 · 반론**을 묶은 인사이트 리포트를 내주는 Next.js 웹앱.
1차 목적은 시니어 자서전 서비스 **'이어'** 수요검증용 내부 도그푸딩.

> ⚠️ **합성 데이터 · 방향성 탐색용 · 절대수치 신뢰 금지**
> Persona data: NVIDIA Nemotron-Personas-Korea (CC BY 4.0)

## 빠른 시작 — 클론해서 로컬 실행

**Claude Code(`claude`)가 설치돼 있으면 API 키 없이** 본인 구독 인증(`claude -p`)으로 돌아갑니다. 필요한 외부 자원은 **Supabase 프로젝트 1개**뿐입니다.

```bash
git clone https://github.com/BigggMorph/mutda && cd mutda
pnpm setup                 # 의존성 + 파이썬 venv + .env.local 생성 (macOS/Linux)
# .env.local 에 Supabase 값 입력 (아래 참조)
pnpm db:migrate            # 스키마 생성 (psql 불필요)
pnpm ingest                # 페르소나 3만명 적재 (최초 1회, 데이터셋 ~1.8GB)
pnpm dev                   # http://localhost:3000
```

빠른 체험은 `SAMPLE_N=5000 pnpm ingest`로 줄여도 됩니다. 다운로드가 자꾸 끊기면 `HF_HUB_DISABLE_XET=1 pnpm ingest`.

### 사전 준비물
- **Node 18.18+ / pnpm**, **Python 3.11+** (인제스트), 그리고 LLM 백엔드 중 하나:
  - **Claude Code(`claude`)** — `claude -p`로 키 없이 (기본, 권장)
  - 또는 **Anthropic API 키** — `LLM_BACKEND=api`
- **Supabase 프로젝트** (무료 플랜 OK).

### .env.local (커밋 금지 — `.gitignore` 처리됨)
```
# LLM: 'cli'(claude -p, 키 불필요) | 'api'(ANTHROPIC_API_KEY). 미설정 시 키 있으면 api, 없으면 cli
LLM_BACKEND=cli
ANTHROPIC_API_KEY=                 # api 백엔드만 필요
SUPABASE_URL=...                   # 웹 런타임 (REST)
SUPABASE_SERVICE_ROLE_KEY=...
SUPABASE_DB_URL=...                # 마이그레이션/인제스트 (직접 연결)
```
> `SUPABASE_DB_URL`: 일부 환경에서 직접 호스트(`db.<ref>.supabase.co`)가 IPv6 전용이라 연결이 안 될 수 있습니다. 그럴 땐 Supabase 대시보드 → Database → **Connection pooling**의 IPv4 풀러 URL(`...pooler.supabase.com:5432`, 사용자 `postgres.<ref>`)을 쓰세요. (웹 런타임은 REST라 영향 없음)

## 사용
홈에서 세그먼트(나이/성별/인원)·가설·문항(리커트/단일/다중/주관식)을 작성하고 **서베이 실행** →
실행 중 진행률 화면(단계·N/M·경과시간) → `/runs/[id]` 리포트(분포 차트·테마·대표 인용·반론) → **HTML 내보내기**(자기완결 단일 파일).

## LLM 백엔드 두 가지
- **`cli`** — `claude -p`로 Claude Code 구독 인증 사용. API 키 불필요, **로컬 전용**. 콜마다 `claude` 프로세스 1개(`--strict-mcp-config`, tmpdir 격리). temperature 미지원.
- **`api`** — `@anthropic-ai/sdk`로 Anthropic API 호출. **배포(Vercel) 시 필수.**

모델 ID는 `src/lib/llm/models.ts` 한 곳: 기본 `claude-haiku-4-5`, 옵션 `claude-sonnet-4-6`.

## 배포 (Vercel)
`claude -p`(CLI) 백엔드는 서버리스에서 동작하지 않습니다(바이너리 없음). 배포 시 **API 백엔드**로 전환하세요.

1. Vercel 환경변수: `LLM_BACKEND=api`, `ANTHROPIC_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
   (`SUPABASE_DB_URL`은 런타임 불필요 — 마이그레이션/인제스트는 로컬에서 1회만.)
2. 데이터는 로컬에서 `pnpm db:migrate && pnpm ingest`로 채워두면, Vercel은 채워진 DB를 REST로 읽습니다.
3. GitHub 연동 후 푸시 또는 `vercel --prod`.

**함수 실행시간:** 서베이는 인원수만큼 LLM을 호출합니다. 라우트는 `maxDuration=300`(5분) — Vercel **Pro**(최대 300s) 권장, **Hobby**(기본 60s)에서는 인원수를 줄이세요(예: 20~30명). 진행률은 NDJSON 스트리밍이라 Vercel Node 런타임에서 그대로 동작합니다.

## 오픈소스 / 라이선스
- 코드: **MIT** (`LICENSE`).
- 페르소나 데이터: NVIDIA Nemotron-Personas-Korea **CC BY 4.0** — 모든 리포트/HTML에 출처 표기.
- 비밀값은 `.env.local`에만(커밋 금지). 공개 저장소에 키가 올라가지 않도록 주의하세요.

## 테스트
```bash
pnpm test                                              # TS (Vitest)
cd scripts/ingest && ../../.venv/bin/python -m pytest  # Python (인제스트)
```

## 응답 생성 엔진 (A안)
1콜 = 1페르소나. 페르소나 자연어 서술을 시스템 컨텍스트로 넣고 1인칭 롤플레이 →
객관식은 스키마 강제 파싱(실패 시 재시도), 동시성 8, 부분 실패 허용(리포트에 "유효 응답 N/M" 표기).
