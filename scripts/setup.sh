#!/usr/bin/env bash
# Mutda 로컬 셋업 — clone 후 `pnpm setup` 한 번이면 의존성/파이썬/환경파일까지 준비된다. (macOS · Linux)
set -euo pipefail
cd "$(dirname "$0")/.."   # 레포 루트

echo "▶ 사전 도구 확인"
for t in node pnpm python3; do
  command -v "$t" >/dev/null || { echo "  ✗ '$t' 가 필요합니다. 설치 후 다시 실행하세요."; exit 1; }
done
if command -v claude >/dev/null; then
  echo "  ✓ claude CLI 감지 — LLM_BACKEND=cli 로 API 키 없이 실행할 수 있어요 (Claude Code 구독 인증)."
else
  echo "  ! claude CLI 미감지 — cli 백엔드를 쓰려면 Claude Code 설치가 필요합니다."
  echo "    (또는 .env.local 에 LLM_BACKEND=api + ANTHROPIC_API_KEY 로 API 백엔드 사용)"
fi

echo "▶ Node 의존성 설치 (pnpm install)"
pnpm install

echo "▶ Python 인제스트용 가상환경"
[ -d .venv ] || python3 -m venv .venv
.venv/bin/pip install -q --upgrade pip
.venv/bin/pip install -q -r scripts/ingest/requirements.txt

echo "▶ 환경변수 파일(.env.local)"
if [ -f .env.local ]; then
  echo "  ✓ .env.local 이미 존재 — 건너뜀"
else
  cp .env.example .env.local
  echo "  ✓ .env.example → .env.local 생성"
fi

cat <<'NEXT'

✅ 설치 완료. 다음 단계:
  1) .env.local 에 Supabase 값 입력
       SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY  (웹 런타임)
       SUPABASE_DB_URL                          (마이그레이션/인제스트 — 직접 연결이 안 되면 IPv4 풀러 URL)
     LLM 은 기본 cli(=claude -p, 키 불필요). API 를 쓰려면 LLM_BACKEND=api + ANTHROPIC_API_KEY.
  2) pnpm db:migrate     # 스키마 생성 (psql 불필요)
  3) pnpm ingest         # 페르소나 3만명 적재 (최초 1회 · 데이터셋 ~1.8GB 다운로드)
                         # 빠른 체험:  SAMPLE_N=5000 pnpm ingest
                         # 다운로드가 자꾸 끊기면:  HF_HUB_DISABLE_XET=1 pnpm ingest
  4) pnpm dev            # http://localhost:3000
NEXT
