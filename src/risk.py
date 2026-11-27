"""事故の型ごとの危険度（推計死亡率）を算出し、「重大型」を決める。

推計死亡率 = 死亡件数（死亡災害DB） ÷ 推計死傷件数（死傷CSVの件数 × 4）
  - 死傷DBは各年約1/4の無作為抽出なので4倍して全体を推計する
  - 期間は両データが重なる2006〜2017年
重大型 = 推計死亡率が全体平均以上の型（「その他」「分類不能」は除く）

出力: results/risk_by_type.csv, results/severe_types.json
使い方: python src/risk.py
"""
import json

import pandas as pd

from config import (EXCLUDED_TYPES, INJURY_SAMPLING_FACTOR, PROCESSED, RESULTS, RISK_YEARS)


def compute(threshold: float | None = None) -> tuple[pd.DataFrame, dict]:
    inj = pd.read_csv(PROCESSED / "injury_all.csv.gz", usecols=["year", "type_code", "type"])
    fat = pd.read_csv(PROCESSED / "fatal_all.csv.gz", usecols=["year", "type_code", "type"])
    inj = inj[inj.year.isin(RISK_YEARS)]
    fat = fat[fat.year.isin(RISK_YEARS)]

    t = pd.DataFrame({
        "死亡件数": fat.groupby("type").size(),
        "死傷抽出件数": inj.groupby("type").size(),
    }).fillna(0).astype(int)
    t["推計死傷件数"] = t["死傷抽出件数"] * INJURY_SAMPLING_FACTOR
    t["推計死亡率_%"] = (t["死亡件数"] / t["推計死傷件数"] * 100).round(3)
    t["死亡に占める割合_%"] = (t["死亡件数"] / t["死亡件数"].sum() * 100).round(2)
    t["死傷に占める割合_%"] = (t["死傷抽出件数"] / t["死傷抽出件数"].sum() * 100).round(2)
    overall = t["死亡件数"].sum() / t["推計死傷件数"].sum() * 100
    th = overall if threshold is None else threshold

    code_of = inj.drop_duplicates("type").set_index("type")["type_code"].to_dict()
    t["type_code"] = t.index.map(code_of).astype(int)
    t["対象"] = ~t["type_code"].isin(EXCLUDED_TYPES)
    t["重大型"] = t["対象"] & (t["推計死亡率_%"] >= th)
    t = t.sort_values("推計死亡率_%", ascending=False)
    info = {
        "overall_death_rate_pct": round(overall, 3),
        "threshold_pct": round(th, 3),
        "severe_types": t.index[t["重大型"]].tolist(),
        "non_severe_types": t.index[t["対象"] & ~t["重大型"]].tolist(),
        "years": [min(RISK_YEARS), max(RISK_YEARS)],
        "note": "死傷CSVは各年約1/4の無作為抽出のため4倍して推計。死傷DBの収録範囲は死亡・休業4日以上。",
    }
    return t, info


def main():
    t, info = compute()
    t.to_csv(RESULTS / "risk_by_type.csv")
    (RESULTS / "severe_types.json").write_text(json.dumps(info, ensure_ascii=False, indent=2))
    print(t.to_string())
    print(json.dumps(info, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
