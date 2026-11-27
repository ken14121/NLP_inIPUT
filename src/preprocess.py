"""前処理：死傷CSV（JNIOSH）と死亡災害DB（厚労省Excel）を共通の形式にそろえ、学習・評価用に分割する。

出力（data/processed/、公開しない）
  injury_all.csv.gz   死傷データ全件（その他・分類不能を含む）
  fatal_all.csv.gz    死亡災害データ全件（その他・分類不能を含む）
  train / valid / test / fatal_test .csv.gz   学習・評価用（その他・分類不能を除く）
出力（results/、公開してよい集計値）
  data_summary.json   件数・分割・重複除去の記録

使い方: python src/preprocess.py
"""
import glob
import json
import re
import unicodedata
import warnings

import pandas as pd

from config import (ACCIDENT_TYPES, EXCLUDED_TYPES, FATAL_TEST_YEARS, PROCESSED, RAW_FATAL,
                    RAW_INJURY, RESULTS, TEST_YEARS, TRAIN_YEARS, VALID_YEARS)

warnings.filterwarnings("ignore")

COLS = ["year", "month", "hour", "text", "ind_l_code", "ind_l", "ind_m_code", "ind_m",
        "ind_s_code", "ind_s", "size", "cause_l_code", "cause_l", "cause_m_code", "cause_m",
        "cause_s_code", "cause_s", "type_code", "type", "age", "source"]


def norm_text(s):
    """表記ゆれの正規化：全角英数→半角（NFKC）、空白の整理。内容は変えない。"""
    if not isinstance(s, str):
        return s
    s = unicodedata.normalize("NFKC", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def to_int(s):
    return pd.to_numeric(s, errors="coerce").astype("Int64")


def load_injury() -> pd.DataFrame:
    """JNIOSHの死傷CSV（平成18〜29年）。JNIOSHがコード表に基づき表記・コードを修正済み。"""
    frames = []
    for f in sorted(glob.glob(str(RAW_INJURY / "SHISYO_*.csv"))):
        d = pd.read_csv(f, dtype=str)
        d = d.rename(columns={
            "西暦": "year", "月": "month", "発生時間": "hour", "災害状況": "text",
            "業種（大分類）コード": "ind_l_code", "業種（大分類）分類名": "ind_l",
            "業種（中分類）コード": "ind_m_code", "業種（中分類）分類名": "ind_m",
            "業種（小分類）コード": "ind_s_code", "業種（小分類）分類名": "ind_s",
            "事業場規模": "size",
            "起因物（大分類）コード": "cause_l_code", "起因物（大分類）分類名": "cause_l",
            "起因物（中分類）コード": "cause_m_code", "起因物（中分類）分類名": "cause_m",
            "起因物（小分類）コード": "cause_s_code", "起因物（小分類）分類名": "cause_s",
            "事故の型コード": "type_code", "事故の型分類名": "type", "年齢": "age"})
        d["source"] = "jniosh_injury"
        frames.append(d)
    return pd.concat(frames, ignore_index=True)


def era_to_year(fn: str) -> int:
    m = re.search(r"sibou_db_([hr])(\d\d)", fn)
    return (1988 if m.group(1) == "h" else 2018) + int(m.group(2))


def load_fatal() -> pd.DataFrame:
    """厚労省の死亡災害DB（平成3年〜令和6年）。見出しが2段、年によって拡張子・シート名が違う。"""
    frames = []
    for f in sorted(glob.glob(str(RAW_FATAL / "sibou_db_*.xls*"))):
        x = pd.ExcelFile(f)
        d = x.parse(x.sheet_names[0], header=None, skiprows=2, dtype=str).iloc[:, :19]
        d.columns = ["id", "month", "hour", "text", "ind_l_code", "ind_l", "ind_m_code", "ind_m",
                     "ind_s_code", "ind_s", "size", "cause_l_code", "cause_l", "cause_m_code",
                     "cause_m", "cause_s_code", "cause_s", "type_code", "type"]
        d = d.drop(columns="id")
        d["year"] = str(era_to_year(f))
        d["age"] = pd.NA
        d["source"] = "mhlw_fatal"
        frames.append(d)
    return pd.concat(frames, ignore_index=True)


def clean(d: pd.DataFrame) -> pd.DataFrame:
    d = d.copy()
    for c in d.columns:
        d[c] = d[c].map(norm_text)
    d = d[d["text"].notna() & (d["text"] != "")]
    for c in ["year", "month", "type_code", "ind_l_code", "age"]:
        d[c] = to_int(d[c])
    # 事故の型はコードを正とし、名称はコード表の名称に統一する。食い違いは記録しておく。
    d["type_raw"] = d["type"]
    d["type"] = d["type_code"].map(lambda c: ACCIDENT_TYPES.get(int(c)) if pd.notna(c) else pd.NA)
    canon = lambda s: re.sub(r"[、・()（）\s等]", "", str(s))
    d["type_mismatch"] = [canon(a) != canon(norm_text(b)) if pd.notna(b) else False
                          for a, b in zip(d["type_raw"], d["type"])]
    d["n_chars"] = d["text"].str.len()
    return d[COLS + ["type_raw", "type_mismatch", "n_chars"]]


def split(injury: pd.DataFrame, fatal: pd.DataFrame):
    usable = lambda d: d[d["type_code"].notna() & ~d["type_code"].isin(EXCLUDED_TYPES)]
    inj = usable(injury)
    log = {"injury_usable": len(inj)}
    # 全く同じ文章は1件にまとめる（同じ災害の複数被災者など）
    before = len(inj)
    inj = inj.drop_duplicates("text", keep="first")
    log["injury_dup_removed"] = before - len(inj)

    train = inj[inj["year"].isin(TRAIN_YEARS)]
    valid = inj[inj["year"].isin(VALID_YEARS)]
    test = inj[inj["year"].isin(TEST_YEARS)]

    fat = usable(fatal)
    fat = fat[fat["year"].isin(FATAL_TEST_YEARS)]
    before = len(fat)
    fat = fat.drop_duplicates("text", keep="first")
    log["fatal_test_dup_removed"] = before - len(fat)
    # 学習・検証に同じ文章がある場合はテストから除く（情報の漏れを防ぐ）
    seen = set(train["text"]) | set(valid["text"])
    log["fatal_test_overlap_removed"] = int(fat["text"].isin(seen).sum())
    fat = fat[~fat["text"].isin(seen)]
    return train, valid, test, fat, log


def main():
    PROCESSED.mkdir(parents=True, exist_ok=True)
    RESULTS.mkdir(parents=True, exist_ok=True)
    injury = clean(load_injury())
    fatal = clean(load_fatal())
    injury.to_csv(PROCESSED / "injury_all.csv.gz", index=False)
    fatal.to_csv(PROCESSED / "fatal_all.csv.gz", index=False)

    train, valid, test, fat, log = split(injury, fatal)
    for name, d in [("train", train), ("valid", valid), ("test", test), ("fatal_test", fat)]:
        d.to_csv(PROCESSED / f"{name}.csv.gz", index=False)

    summary = {
        "injury_rows": len(injury), "fatal_rows": len(fatal),
        "injury_years": [int(injury.year.min()), int(injury.year.max())],
        "fatal_years": [int(fatal.year.min()), int(fatal.year.max())],
        "fatal_type_name_mismatch": int(fatal["type_mismatch"].sum()),
        "injury_type_name_mismatch": int(injury["type_mismatch"].sum()),
        "fatal_same_year_same_text_rows": int(fatal.duplicated(["year", "text"]).sum()),
        **log,
        "split_sizes": {"train": len(train), "valid": len(valid), "test": len(test), "fatal_test": len(fat)},
        "label_counts": {n: d["type"].value_counts().to_dict()
                         for n, d in [("train", train), ("valid", valid), ("test", test), ("fatal_test", fat)]},
    }
    (RESULTS / "data_summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2))
    print(json.dumps({k: v for k, v in summary.items() if k != "label_counts"}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
