#!/usr/bin/env bash
# Mutda 로컬 셋업 — clone 후 `pnpm run setup` 한 번이면 의존성/파이썬/환경파일까지 준비된다. (macOS · Linux)
# 주의: `setup`은 pnpm 내장 명령과 겹치므로 반드시 `pnpm run setup`으로 실행한다.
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
.venv/bin/pip install -q -r scripts/ingest/requirements-dev.txt   # 런타임 + pytest

echo "▶ 환경변수 파일(.env.local)"
if [ -f .env.local ]; then
  echo "  ✓ .env.local 이미 존재 — 건너뜀"
else
  cp .env.example .env.local
  echo "  ✓ .env.example → .env.local 생성"
fi

cat <<'NEXT'

✅ 설치 완료.

기본 설정은 "로컬 SQLite + claude -p" 라 외부 서비스 없이 바로 됩니다 (claude 설치 시):
  pnpm ingest            # 페르소나 3만명 적재 (최초 1회 · 데이터셋 ~1.8GB)
                         # 빠른 체험:  SAMPLE_N=5000 pnpm ingest
                         # 다운로드가 자꾸 끊기면:  HF_HUB_DISABLE_XET=1 pnpm ingest
  pnpm dev               # http://localhost:3000

Supabase/Anthropic API 를 쓰려면 .env.local 에서:
  - DB:  DB_BACKEND=supabase + SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / SUPABASE_DB_URL,  그 뒤 `pnpm db:migrate`
  - LLM: LLM_BACKEND=api + ANTHROPIC_API_KEY
NEXT
