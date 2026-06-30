# Mutda (묻다)

합성 페르소나 패널에게 설문을 돌려 **분포 · 테마 · 대표 인용 · 반론**을 묶은 리포트를 만드는 로컬 우선 리서치 도구입니다.

NVIDIA의 한국인 합성 페르소나([Nemotron-Personas-Korea](https://huggingface.co/datasets/nvidia/Nemotron-Personas-Korea))를 패널로 쓰고, LLM은 [Claude Code](https://claude.com/claude-code)(`claude -p`)로 돌립니다. 그래서 API 키나 외부 DB 없이도 클론하면 바로 로컬에서 돌아갑니다.

> 합성 데이터입니다. 방향을 잡는 용도이지 절대수치로 믿을 것은 아닙니다.

![Mutda 리포트 예시](docs/report.png)

## 배경

고객 인터뷰는 가장 확실한 검증 수단이지만 비싸고 느립니다. 그래서 많은 초기 제품이 검증을 건너뜁니다. Mutda는 진짜 사람을 만나기 전에 가설을 다듬고 인터뷰 질문을 점검하면서, 놓친 반론을 미리 긁어내는 보조 도구입니다. 인터뷰를 대체하지는 않습니다.

## 빠른 시작

필요한 것은 **Node 22+**, **pnpm**, **Python 3.11+**, 그리고 [Claude Code](https://claude.com/claude-code)(`claude`)입니다.

```bash
git clone https://github.com/BigggMorph/mutda
cd mutda
pnpm setup     # 의존성 · 파이썬 환경 · .env.local 준비
pnpm ingest    # 페르소나를 로컬 DB(mutda.db)에 적재 — 최초 한 번
pnpm dev       # http://localhost:3000
```

기본값이 **로컬 SQLite + `claude -p`** 라서 계정도 API 키도 필요 없습니다.
처음 적재할 때는 데이터셋(약 1.8GB)을 내려받느라 몇 분 걸립니다. 가볍게 살펴보려면 `SAMPLE_N=5000 pnpm ingest`를 쓰면 됩니다.

## 사용 방법

1. 세그먼트(나이 · 성별 · 인원)와 가설, 문항(리커트 · 단일 · 다중 · 주관식)을 작성합니다.
2. 실행하면 페르소나마다 1인칭으로 답하고, 진행률이 실시간으로 표시됩니다.
3. 리포트에서 분포 차트 · 테마 · 대표 인용 · 반론을 확인하고, 한 파일짜리 HTML로 내보냅니다.
4. 지난 조사는 `/runs`에서 검색하고, 이름을 바꾸거나 휴지통으로 정리합니다.

## 동작 방식

페르소나 한 명당 LLM을 한 번 호출합니다. 그 사람의 서술을 시스템 프롬프트에 넣어 1인칭으로 답하게 한 뒤, 객관식은 정해진 형식으로 강제 파싱합니다. 8개씩 동시에 돌리는데, 일부가 실패해도 멈추지 않고 "유효 응답 N/M"으로 표시합니다. 객관식 분포는 로컬에서 집계하고, 주관식 답변은 LLM 한 번으로 테마와 인용, 반론을 묶습니다.

## 설정

`pnpm setup`이 만들어 준 `.env.local`에서 백엔드를 바꿉니다.

| 변수 | 기본 | 설명 |
|---|---|---|
| `LLM_BACKEND` | `cli` | `cli` = `claude -p`(키 불필요) · `api` = Anthropic API (`ANTHROPIC_API_KEY` 필요) |
| `DB_BACKEND` | `sqlite` | `sqlite` = 로컬 `mutda.db` · `supabase` = Postgres |

모델은 `src/lib/llm/models.ts` 한 곳에서 바꿉니다(기본값은 `claude-haiku-4-5`).

## 개발

```bash
pnpm test      # 단위 테스트 (Vitest)
pnpm build     # 프로덕션 빌드
```

인제스트(파이썬) 테스트는 `cd scripts/ingest && ../../.venv/bin/python -m pytest`로 돌립니다.

## 배포

서버리스나 공유 환경에서는 `claude` 바이너리도 로컬 파일도 쓸 수 없습니다. 그럴 때만 API 백엔드와 호스티드 DB로 바꿉니다. 자세한 내용은 [docs/deploy.md](docs/deploy.md)를 참고하세요.

## 라이선스

코드는 **MIT** 라이선스입니다. 페르소나 데이터는 NVIDIA Nemotron-Personas-Korea([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/))를 따르며, 모든 리포트와 HTML 내보내기에 출처를 표기합니다.
