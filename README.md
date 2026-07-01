# Mutda (묻다)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![CI](https://github.com/BigggMorph/mutda/actions/workflows/ci.yml/badge.svg)](https://github.com/BigggMorph/mutda/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-%E2%89%A520.19-brightgreen.svg)](#빠른-시작)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

합성 페르소나 패널을 대상으로 설문을 실행해 **분포 · 테마 · 대표 인용 · 반론**을 묶은 리포트를 만드는 로컬 우선 리서치 도구입니다.

> **English** — Mutda ("to ask") is a local-first research tool that runs your survey against a panel of synthetic Korean personas and returns a report of distributions, themes, representative quotes, and counterarguments. Docs are in Korean.

NVIDIA의 한국인 합성 페르소나([Nemotron-Personas-Korea](https://huggingface.co/datasets/nvidia/Nemotron-Personas-Korea))를 패널로 쓰고, LLM은 [Claude Code](https://claude.com/claude-code)(`claude -p`)를 사용합니다.

![Mutda 리포트 예시](docs/report.png)

## 배경

고객 인터뷰는 가장 확실한 검증 수단이지만 비싸고 느립니다. 그래서 많은 초기 제품이 검증을 건너뜁니다. Mutda는 실제 고객을 만나기 전에 가설을 다듬고 인터뷰 질문을 점검하면서, 놓친 반론을 미리 찾아내는 보조 도구입니다. 인터뷰를 대체하지는 않습니다.

## 빠른 시작

필요한 것은 **Node 20.19+**(22 LTS 권장), **pnpm**, **Python 3.9+**, 그리고 [Claude Code](https://claude.com/claude-code)(`claude`)입니다.

```bash
git clone https://github.com/BigggMorph/mutda
cd mutda
pnpm run setup   # 의존성 · 파이썬 환경 · .env.local 준비
pnpm ingest      # 페르소나를 로컬 DB(mutda.db)에 적재 — 최초 한 번
pnpm dev         # http://localhost:3000
```

> `setup`은 pnpm 내장 명령과 이름이 겹치므로 반드시 `pnpm run setup`으로 실행하세요. (`pnpm setup`은 pnpm 자체 셋업입니다.)

기본값이 **로컬 SQLite + `claude -p`** 라서 별도의 API 키는 필요 없습니다 — 단, `claude` CLI 설치와 Claude Code 로그인(구독 인증)은 필요합니다.
처음 데이터를 적재할 때 데이터셋(약 1.8GB) 다운로드에 몇 분정도 시간이 소요됩니다. 가볍게 살펴보려면 `SAMPLE_N=5000 pnpm ingest`, 다운로드가 자꾸 끊기면 `HF_HUB_DISABLE_XET=1 pnpm ingest`를 쓰면 됩니다.

## 사용 방법

1. 세그먼트(나이 · 성별 · 인원), **실행 모델**, 가설, 문항(리커트 · 단일 · 다중 · 주관식)을 작성합니다.
2. 실행하면 페르소나마다 1인칭으로 답하고, 진행률이 실시간으로 표시됩니다.
3. 리포트에서 분포 차트 · 테마 · 대표 인용 · 반론을 확인하고, 한 파일짜리 HTML(분포는 표로 표기)로 내보냅니다.
4. 지난 조사는 `/runs`에서 검색하고, 이름을 바꾸거나 휴지통으로 정리합니다.

## 동작 방식

페르소나 한 명당 LLM을 한 번 호출합니다. 그 사람의 서술을 시스템 프롬프트에 넣어 1인칭으로 답하게 한 뒤, 객관식은 정해진 형식으로 강제 파싱합니다. 8개씩 동시에 실행하는데, 일부가 실패해도 멈추지 않고 "유효 응답 N/M"으로 표시합니다. 객관식 분포는 로컬에서 집계하고, 주관식 답변은 LLM 한 번으로 테마와 인용, 반론을 묶습니다.

## 기술 스택

| 영역 | 사용 기술 |
|---|---|
| 프런트엔드 | Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Chart.js |
| LLM | Claude Code CLI(`claude -p`) 또는 Anthropic SDK(`@anthropic-ai/sdk`) |
| 데이터 | SQLite(로컬 · 무설정) · Supabase / Postgres(배포) |
| 인제스트 | Python — pandas · pyarrow · huggingface_hub |
| 테스트 | Vitest · Testing Library · pytest |

## 프로젝트 구조

```
src/
  app/                 Next.js App Router (페이지 · API 라우트 · 컴포넌트)
    api/runs/          조사 생성 · 조회 · HTML 내보내기 라우트
    components/        SurveyBuilder · Report · 분포 차트 · 진행률 · 목록
    runs/              /runs 기록 화면
  lib/
    survey/            문항 스키마 · 프롬프트 · 파서
    personas/          페르소나 저장소 · 타입
    runner/            오케스트레이션 · 동시 실행 · 진행 이벤트
    llm/               Claude 백엔드(cli/api) · 모델 목록
    insights/          분포 집계 · 테마·인용·반론 종합 · HTML 내보내기
    db/                SQLite · Supabase 저장소
    supabase/          Supabase 서버 클라이언트
scripts/
  ingest/              페르소나 데이터셋 적재(파이썬)
  migrate.py           Supabase 스키마 마이그레이션
  setup.sh             로컬 셋업 스크립트
supabase/migrations/   SQL 마이그레이션
docs/                  배포 가이드 · 스크린샷
```

## 설정

`pnpm run setup`이 만들어 준 `.env.local`에서 백엔드를 바꿉니다.

| 변수 | 기본 | 설명 |
|---|---|---|
| `LLM_BACKEND` | `cli` | `cli` = `claude -p`(키 불필요) · `api` = Anthropic API (`ANTHROPIC_API_KEY` 필요) |
| `DB_BACKEND` | `sqlite` | `sqlite` = 로컬 `mutda.db` · `supabase` = Postgres |

실행할 모델은 화면의 **실행 모델** 드롭다운에서 조사마다 고릅니다 — **빠른 탐색**(Haiku · 기본) · **정밀 분석**(Sonnet) · **최고 품질**(Opus). 어떤 모델로 돌렸는지는 리포트와 `/runs` 기록에 함께 표시됩니다. 선택지 목록과 기본값은 `src/lib/llm/models.ts` 한 곳에서 정의합니다(기본값 `claude-haiku-4-5`).

## 개발

```bash
pnpm lint       # ESLint
pnpm typecheck  # 타입 검사 (tsc --noEmit)
pnpm test       # 단위 테스트 (Vitest)
pnpm build      # 프로덕션 빌드
```

인제스트(파이썬) 테스트는 `cd scripts/ingest && ../../.venv/bin/python -m pytest`로 실행합니다.

## 배포

서버리스나 공유 환경에서는 `claude` 바이너리도 로컬 파일도 쓸 수 없습니다. 그럴 때만 API 백엔드와 호스티드 DB로 바꿉니다. 자세한 내용은 [docs/deploy.md](docs/deploy.md)를 참고하세요.

## 기여

기여를 환영합니다. 브랜치 전략, 커밋/PR 규칙, 이슈 제출 방법은 [CONTRIBUTING.md](CONTRIBUTING.md)를 참고하세요.

## 보안

취약점을 발견하면 공개 이슈 대신 [SECURITY.md](SECURITY.md)의 비공개 신고 경로로 알려 주세요.

## 라이선스

코드는 **MIT** 라이선스입니다. 페르소나 데이터는 NVIDIA Nemotron-Personas-Korea([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/))를 따르며, 모든 리포트와 HTML 내보내기에 출처를 표기합니다.
