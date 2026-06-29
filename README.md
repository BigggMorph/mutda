# Mutda (묻다)

NVIDIA **Nemotron-Personas-Korea** 합성 페르소나를 패널로 배치 서베이를 돌려
**분포 · 테마 · 대표 인용 · 반론**을 묶은 인사이트 리포트를 내주는 Next.js 웹앱.
1차 목적은 시니어 자서전 서비스 **'이어'** 수요검증용 내부 도그푸딩.

> ⚠️ **합성 데이터 · 방향성 탐색용 · 절대수치 신뢰 금지**
> Persona data: NVIDIA Nemotron-Personas-Korea (CC BY 4.0)

## 스택
Next.js 16 (App Router) · TypeScript · Tailwind · Vitest · Supabase Postgres ·
Claude (API 또는 `claude -p` CLI) · Chart.js · (인제스트) Python 3.12 + pandas.

## 설정

`.env.local` 작성 (`.env.example` 참고, **커밋 금지**):

```
# LLM 백엔드: 'cli'(claude -p, 키 불필요) | 'api'(ANTHROPIC_API_KEY)
# 미설정 시 키 있으면 api, 없으면 cli
LLM_BACKEND=cli
ANTHROPIC_API_KEY=           # api 백엔드만 필요
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
SUPABASE_DB_URL=...          # 인제스트/마이그레이션 (IPv4 풀러 권장)
```

### LLM 백엔드 두 가지
- **`cli`** — `claude -p`로 Claude Code 구독 인증을 그대로 사용. API 키 불필요. 로컬 도그푸딩용.
  콜마다 `claude` 프로세스 1개 기동(`--strict-mcp-config`, tmpdir 격리). temperature는 미지원.
- **`api`** — `@anthropic-ai/sdk`로 Anthropic API 직접 호출. 배포(Vercel) 시 사용.

모델 ID는 `src/lib/llm/models.ts` 한 곳: 기본 `claude-haiku-4-5`, 옵션 `claude-sonnet-4-6`.

## 설치
```bash
pnpm install
# (인제스트용 파이썬)
python3 -m venv .venv && .venv/bin/pip install -r scripts/ingest/requirements.txt
```

## DB 마이그레이션
```bash
psql "$SUPABASE_DB_URL" -f supabase/migrations/0001_init.sql
# psql이 없으면:
.venv/bin/python -c "import os,psycopg2;psycopg2.connect(os.environ['SUPABASE_DB_URL']).cursor().execute(open('supabase/migrations/0001_init.sql').read())"
```

## 페르소나 인제스트 (1회, 30,000명 층화샘플)
```bash
set -a && . ./.env.local && set +a
cd scripts/ingest && SAMPLE_N=30000 ../../.venv/bin/python ingest.py
# → "ingested 30000 personas"
```

## 실행
```bash
pnpm dev   # http://localhost:3000
```
홈에서 세그먼트(나이/지역/직업)·가설·문항(리커트/단일/다중/주관식)을 작성하고 **서베이 실행** →
`/runs/[id]` 리포트(분포 차트·테마·대표 인용·반론) → **HTML로 내보내기**(자기완결 단일 파일).

## 테스트
```bash
pnpm test                                   # TS (Vitest)
cd scripts/ingest && ../../.venv/bin/python -m pytest   # Python (인제스트)
```

## 응답 생성 엔진 (A안)
1콜 = 1페르소나. 페르소나 자연어 서술을 시스템 컨텍스트로 넣고 1인칭 롤플레이 →
객관식은 스키마 강제 파싱(실패 시 재시도), 동시성 8, 부분 실패 허용(리포트에 "유효 응답 N/M" 표기).
