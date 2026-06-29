import pandas as pd

def stratified_sample(df: pd.DataFrame, strata_cols: list[str], n: int, seed: int) -> pd.DataFrame:
    total = len(df)
    if n >= total:
        return df.copy()
    groups = list(df.groupby(strata_cols, sort=True))
    # 비례 할당 + 잔여를 큰 그룹부터 채움
    raw = [(key, g, len(g) / total * n) for key, g in groups]
    alloc = {id(g): int(quota) for _, g, quota in raw}
    assigned = sum(alloc.values())
    remainder = n - assigned
    for key, g, quota in sorted(raw, key=lambda x: x[2] - int(x[2]), reverse=True):
        if remainder <= 0:
            break
        alloc[id(g)] += 1
        remainder -= 1
    parts = []
    for _, g, _ in raw:
        k = min(alloc[id(g)], len(g))
        if k > 0:
            parts.append(g.sample(n=k, random_state=seed))
    return pd.concat(parts).reset_index(drop=True)
