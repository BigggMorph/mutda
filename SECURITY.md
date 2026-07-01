# 보안 정책 (Security Policy)

## 지원 범위

Mutda는 아직 초기 단계 프로젝트로, 보안 수정은 `main` 브랜치의 최신 커밋을 기준으로 제공합니다.

## 취약점 신고 (Reporting a Vulnerability)

취약점은 **공개 이슈로 올리지 말아 주세요.** 대신 비공개로 알려 주시면 확인 후 수정하겠습니다.

- 권장: GitHub의 **[Security Advisories](https://github.com/BigggMorph/mutda/security/advisories/new)** 로 비공개 신고
- 대안: 메인테이너에게 직접 연락 (`biggg.morph@gmail.com`)

신고 시 아래를 포함해 주시면 대응이 빠릅니다.

- 취약점 유형과 영향 범위
- 재현 절차 (가능하면 최소 재현 예시)
- 관련 설정 — `LLM_BACKEND`(cli/api), `DB_BACKEND`(sqlite/supabase), 버전

접수 후 합리적인 기간 안에 회신하고, 수정과 공개 시점을 함께 조율하겠습니다.

## 크리덴셜 주의

이 프로젝트는 `ANTHROPIC_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_URL` 같은 민감한 값을 다룹니다.

- 이 값들은 `.env.local`에만 두세요. `.gitignore`가 `.env*`(단, `.env.example` 제외)를 무시하도록 설정돼 있습니다.
- 실제 키를 커밋하거나 이슈/PR/스크린샷에 노출하지 마세요.
- `SUPABASE_SERVICE_ROLE_KEY`는 RLS를 우회하는 관리자 키이므로 서버 환경에서만 사용하세요.
