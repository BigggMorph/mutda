"""Supabase 스키마 적용 — psql 없이 psycopg2로 supabase/migrations/*.sql 를 실행한다.
SQLite 백엔드일 때는 스키마가 자동 생성되므로 아무것도 하지 않는다.
사용: pnpm db:migrate
"""
import os, glob, sys


def backend() -> str:
    b = os.environ.get("DB_BACKEND")
    if b in ("sqlite", "supabase"):
        return b
    return "supabase" if os.environ.get("SUPABASE_DB_URL") else "sqlite"


def main() -> None:
    if backend() == "sqlite":
        print("SQLite 백엔드: 스키마는 첫 실행/인제스트 때 자동 생성됩니다. 별도 마이그레이션이 필요 없습니다.")
        return

    db = os.environ.get("SUPABASE_DB_URL")
    if not db:
        sys.exit("SUPABASE_DB_URL 이 없습니다. .env.local 을 채운 뒤 `pnpm db:migrate` 로 실행하세요.")

    import psycopg2
    conn = psycopg2.connect(db, connect_timeout=15)
    conn.autocommit = True
    cur = conn.cursor()

    cur.execute("select to_regclass('public.personas')")
    if cur.fetchone()[0] is not None:
        print("마이그레이션이 이미 적용되어 있습니다 (personas 테이블 존재). 건너뜁니다.")
        conn.close()
        return

    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    files = sorted(glob.glob(os.path.join(root, "supabase", "migrations", "*.sql")))
    if not files:
        sys.exit("적용할 마이그레이션(supabase/migrations/*.sql)이 없습니다.")
    for f in files:
        cur.execute(open(f, encoding="utf-8").read())
        print("적용:", os.path.basename(f))

    conn.close()
    print("마이그레이션 완료.")


if __name__ == "__main__":
    main()
