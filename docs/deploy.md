# 배포 (API + Supabase)

로컬에서는 SQLite + `claude -p`로 충분하다. 하지만 서버리스나 공유 환경(예: Vercel)에는 `claude` 바이너리도 로컬 파일도 없으니, API 백엔드와 호스티드 DB로 바꿔야 한다.

## 1. 백엔드 전환

`.env.local`(또는 배포 환경변수):

```
LLM_BACKEND=api
ANTHROPIC_API_KEY=...
DB_BACKEND=supabase
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
```

## 2. 데이터 적재 (로컬에서 한 번)

`SUPABASE_DB_URL`을 추가한 뒤:

```bash
pnpm db:migrate    # 스키마 생성 (psql 불필요, psycopg2)
pnpm ingest        # 페르소나 적재
```

> 직접 호스트(`db.<ref>.supabase.co`)가 IPv6 전용이라 연결이 막히면, 대시보드 → Database → Connection pooling 의 IPv4 풀러 URL(`...pooler.supabase.com:5432`, 사용자 `postgres.<ref>`)을 쓴다. 웹 런타임은 REST라 영향받지 않는다.

## 3. Vercel

위 환경변수를 넣고 GitHub 연동 후 푸시하거나 `vercel --prod`. 데이터는 이미 채워진 Supabase를 REST로 읽는다.

서베이는 인원수만큼 LLM을 호출하므로 라우트에 `maxDuration=300`(5분)이 걸려 있다 — Vercel **Pro**(최대 300s)를 권장하고, **Hobby**(60s)에서는 인원수를 줄인다. 진행률은 NDJSON 스트리밍이라 Vercel Node 런타임에서 그대로 동작한다.
