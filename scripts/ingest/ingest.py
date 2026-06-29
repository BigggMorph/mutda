import os, uuid, glob
import pandas as pd
import psycopg2
from psycopg2.extras import execute_values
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

def build_persona_full(row: dict) -> str:
    parts = [str(row.get(f, "")).strip() for f in PERSONA_FIELDS]
    return "\n\n".join(p for p in parts if p)

def load_dataframe() -> pd.DataFrame:
    path = snapshot_download(REPO, repo_type="dataset", allow_patterns=["data/*.parquet"])
    files = sorted(glob.glob(os.path.join(path, "data", "*.parquet")))
    return pd.concat((pd.read_parquet(f) for f in files), ignore_index=True)

def main():
    df = load_dataframe()
    df["age"] = df["age"].astype(int)
    sample = stratified_sample(df, STRATA, SAMPLE_N, SEED)
    rows = []
    for _, r in sample.iterrows():
        rows.append((
            str(r.get("uuid") or uuid.uuid4()), int(r["age"]), r["sex"],
            r.get("marital_status"), r.get("family_type"), r.get("housing_type"),
            r.get("education_level"), r.get("occupation"), r["province"], r.get("district"),
            str(r.get("persona", "")).strip(), build_persona_full(r.to_dict()),
        ))
    conn = psycopg2.connect(os.environ["SUPABASE_DB_URL"])
    with conn, conn.cursor() as cur:
        execute_values(cur, """
            insert into personas (id, age, sex, marital_status, family_type, housing_type,
              education_level, occupation, province, district, persona_concise, persona_full)
            values %s on conflict (id) do nothing
        """, rows, page_size=1000)
    conn.close()
    print(f"ingested {len(rows)} personas")

if __name__ == "__main__":
    main()
