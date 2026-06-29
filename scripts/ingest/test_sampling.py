import pandas as pd
from sampling import stratified_sample
from ingest import build_persona_full

def _df():
    # province A: 80행, B: 20행 (비율 4:1)
    rows = [{"province": "A", "i": i} for i in range(80)]
    rows += [{"province": "B", "i": i} for i in range(20)]
    return pd.DataFrame(rows)

def test_preserves_strata_ratio():
    out = stratified_sample(_df(), ["province"], n=10, seed=42)
    counts = out["province"].value_counts().to_dict()
    assert counts["A"] == 8
    assert counts["B"] == 2
    assert len(out) == 10

def test_returns_all_when_n_exceeds_total():
    out = stratified_sample(_df(), ["province"], n=1000, seed=1)
    assert len(out) == 100

def test_is_deterministic_with_seed():
    a = stratified_sample(_df(), ["province"], n=10, seed=7)
    b = stratified_sample(_df(), ["province"], n=10, seed=7)
    assert a.reset_index(drop=True).equals(b.reset_index(drop=True))

def test_build_persona_full_concatenates_nonempty():
    row = {
        "professional_persona": "직업 서술",
        "family_persona": "가족 서술",
        "arts_persona": "",
        "cultural_background": "문화 배경",
    }
    out = build_persona_full(row)
    assert "직업 서술" in out and "가족 서술" in out and "문화 배경" in out
    assert out.count("\n\n") >= 2  # 빈 필드는 제외되어 구분자 누적 없음
