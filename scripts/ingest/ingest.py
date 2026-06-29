import os, uuid, glob
import pandas as pd
from huggingface_hub import snapshot_download
from sampling import stratified_sample

REPO = "nvidia/Nemotron-Personas-Korea"
PERSONA_FIELDS = [
    "professional_persona", "family_persona", "sports_persona", "arts_persona",
    "travel_persona", "culinary_persona", "cultural_background",
    "skills_and_expertise", "hobbies_and_interests", "career_goals_and_ambitions",
]
STRATA = ["province", "age", "occupation"]
SAMPLE_N = int(os.environ.get("SAMPLE_N", "30000"))
SEED = 42
REPO_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

SQLITE_DDL = """
create table if not exists personas (
  id text primary key, age integer not null, sex text not null, marital_status text, family_type text,
  housing_type text, education_level text, occupation text, province text not null, district text,
  persona_concise text not null, persona_full text not null
);
create index if not exists personas_age_idx on personas(age);
create index if not exists personas_province_idx on personas(province);
"""


def build_persona_full(row: dict) -> str:
    parts = [str(row.get(f, "")).strip() for f in PERSONA_FIELDS]
    return "\n\n".join(p for p in parts if p)


def load_dataframe() -> pd.DataFrame:
    path = snapshot_download(REPO, repo_type="dataset", allow_patterns=["data/*.parquet"])
    files = sorted(glob.glob(os.path.join(path, "data", "*.parquet")))
    return pd.concat((pd.read_parquet(f) for f in files), ignore_index=True)


def rows_from_sample(sample: pd.DataFrame) -> list:
    rows = []
    for _, r in sample.iterrows():
        rows.append((
            str(r.get("uuid") or uuid.uuid4()), int(r["age"]), r["sex"],
            r.get("marital_status"), r.get("family_type"), r.get("housing_type"),
            r.get("education_level"), r.get("occupation"), r["province"], r.get("district"),
            str(r.get("persona", "")).strip(), build_persona_full(r.to_dict()),
        ))
    return rows


def _normalize(rows: list) -> list:
    # pandas NaN/None → SQLite/PG NULL 로 안전하게
    out = []
    for t in rows:
        out.append(tuple(None if (v is None or (isinstance(v, float) and pd.isna(v))) else v for v in t))
    return out


def insert_sqlite(rows: list) -> str:
    import sqlite3
    path = os.environ.get("SQLITE_PATH") or os.path.join(REPO_ROOT, "mutda.db")
    conn = sqlite3.connect(path)
    conn.executescript(SQLITE_DDL)
    conn.executemany(
        """insert or ignore into personas
           (id, age, sex, marital_status, family_type, housing_type, education_level,
            occupation, province, district, persona_concise, persona_full)
           values (?,?,?,?,?,?,?,?,?,?,?,?)""",
        _normalize(rows),
    )
    conn.commit()
    conn.close()
    return path


def insert_postgres(rows: list) -> str:
    import psycopg2
    from psycopg2.extras import execute_values
    conn = psycopg2.connect(os.environ["SUPABASE_DB_URL"])
    with conn, conn.cursor() as cur:
        execute_values(cur, """
            insert into personas (id, age, sex, marital_status, family_type, housing_type,
              education_level, occupation, province, district, persona_concise, persona_full)
            values %s on conflict (id) do nothing
        """, rows, page_size=1000)
    conn.close()
    return "supabase"


def backend() -> str:
    b = os.environ.get("DB_BACKEND")
    if b in ("sqlite", "supabase"):
        return b
    return "supabase" if os.environ.get("SUPABASE_DB_URL") else "sqlite"


def main():
    df = load_dataframe()
    df["age"] = df["age"].astype(int)
    sample = stratified_sample(df, STRATA, SAMPLE_N, SEED)
    rows = rows_from_sample(sample)
    if backend() == "sqlite":
        dest = insert_sqlite(rows)
        print(f"ingested {len(rows)} personas → sqlite ({dest})")
    else:
        insert_postgres(rows)
        print(f"ingested {len(rows)} personas → supabase")


if __name__ == "__main__":
    main()
