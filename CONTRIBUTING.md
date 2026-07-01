# 기여 가이드

Mutda에 관심 가져 주셔서 감사합니다. 버그 리포트, 기능 제안, 문서 개선, 코드 기여 모두 환영합니다.

## 시작하기

로컬 환경 셋업과 실행은 [README의 빠른 시작](README.md#빠른-시작)을 따르세요.

```bash
pnpm run setup   # 의존성 · 파이썬 환경 · .env.local
pnpm ingest      # 페르소나 적재 (최초 1회 · 가볍게는 SAMPLE_N=5000 pnpm ingest)
pnpm dev
```

기본 스택(로컬 SQLite + `claude -p`)이면 외부 서비스 없이 바로 개발할 수 있습니다.

## 이슈

- 버그·기능 제안은 [이슈 템플릿](.github/ISSUE_TEMPLATE)을 사용해 주세요.
- 보안 취약점은 공개 이슈로 올리지 말고 [SECURITY.md](SECURITY.md)의 비공개 경로로 알려 주세요.
- 큰 변경(아키텍처·의존성 추가·동작 변경)은 PR을 열기 전에 이슈로 먼저 논의하면 좋습니다.

## 브랜치 · 커밋 · PR

- **브랜치**: `main`에서 분기해 `feat/...`, `fix/...`, `docs/...`, `chore/...` 형태로 만듭니다.
- **커밋**: [Conventional Commits](https://www.conventionalcommits.org/) 형식을 권장합니다 — 예: `fix(cli): ...`, `feat(llm): ...`. 기존 커밋 로그와 톤을 맞춰 주세요.
- **PR**: `main`을 대상으로 열고, [PR 템플릿](.github/pull_request_template.md)의 항목을 채웁니다. 작게 쪼갠 PR이 리뷰하기 쉽습니다.

## 제출 전 확인

PR을 열기 전에 아래를 로컬에서 통과시켜 주세요 (CI도 동일하게 검사합니다).

```bash
pnpm lint       # ESLint
pnpm typecheck  # 타입 검사 (tsc --noEmit)
pnpm test       # 단위 테스트 (Vitest)
pnpm build      # 프로덕션 빌드
```

파이썬 인제스트(`scripts/ingest`)를 건드렸다면:

```bash
cd scripts/ingest && ../../.venv/bin/python -m pytest
```

- 동작을 바꾸거나 추가했다면 테스트도 함께 추가/수정해 주세요.
- 사용자에게 보이는 변경(UI · 명령 · 환경변수)은 README도 같이 업데이트해 주세요.

## 라이선스

기여하신 코드는 프로젝트와 동일하게 [MIT](LICENSE) 라이선스로 배포됩니다.
