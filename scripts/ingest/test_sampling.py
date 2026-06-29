import pandas as pd
from sampling import stratified_sample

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
