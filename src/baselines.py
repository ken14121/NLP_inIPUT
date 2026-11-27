"""ベースラインの学習と評価。

比較するもの
  majority     多数派クラス（常に最多の型を答える）
  rule         キーワードルール（src/rules.py）
  tfidf_lr     文字n-gram TF-IDF + ロジスティック回帰
  tfidf_lr_bal 同上 + クラス重み（不均衡対策の効果の目安）
  tfidf_svm    文字n-gram TF-IDF + 線形SVM
  tabular_gbdt 表データのみ（業種・事業場規模・発生時間・月・年齢）の LightGBM
               ※ 起因物は事故の型と同時に人が付ける情報で、報告時点では未確定のため使わない

評価：検証（2015）、主テスト（2016〜2017）、重大災害テスト（死亡DB 2018〜2024）
出力：results/baselines_metrics.json, results/baselines_table.md（集計値のみ）
      outputs/preds_*.csv.gz（文章を含むため公開しない）
使い方: python src/baselines.py
"""
import json
import time

import lightgbm as lgb
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.svm import LinearSVC

import rules
from config import LABEL_NAMES, OUTPUTS, PROCESSED, RESULTS, SEED
from metrics import bootstrap_ci, evaluate, load_severe, mcnemar

SPLITS = ["valid", "test", "fatal_test"]


def load():
    return {n: pd.read_csv(PROCESSED / f"{n}.csv.gz") for n in ["train"] + SPLITS}


def tabular_features(d: pd.DataFrame) -> pd.DataFrame:
    hour = d["hour"].astype(str).str.extract(r"^(\d+)")[0]
    x = pd.DataFrame({
        "ind_l": d["ind_l"].astype(str), "ind_m": d["ind_m"].astype(str),
        "size": d["size"].astype(str), "hour": pd.to_numeric(hour, errors="coerce"),
        "month": pd.to_numeric(d["month"], errors="coerce"),
        "age": pd.to_numeric(d["age"], errors="coerce"),
    })
    for c in ["ind_l", "ind_m", "size"]:
        x[c] = x[c].astype("category")
    return x


def main():
    OUTPUTS.mkdir(exist_ok=True)
    data = load()
    tr = data["train"]
    severe = load_severe()
    preds, probas, times = {}, {}, {}

    # 多数派
    maj = tr["type"].value_counts().index[0]
    preds["majority"] = {s: [maj] * len(data[s]) for s in SPLITS}

    # ルール
    t0 = time.time()
    preds["rule"] = {s: rules.predict(data[s]["text"]) for s in SPLITS}
    times["rule"] = time.time() - t0

    # TF-IDF
    t0 = time.time()
    vec = TfidfVectorizer(analyzer="char", ngram_range=(1, 3), min_df=3, sublinear_tf=True,
                          max_features=300000)
    Xtr = vec.fit_transform(tr["text"])
    X = {s: vec.transform(data[s]["text"]) for s in SPLITS}
    times["tfidf_vectorize"] = time.time() - t0
    models = {
        "tfidf_lr": LogisticRegression(C=4.0, max_iter=300, n_jobs=-1),
        "tfidf_lr_bal": LogisticRegression(C=4.0, max_iter=300, n_jobs=-1, class_weight="balanced"),
        "tfidf_svm": LinearSVC(C=0.5),
    }
    for name, m in models.items():
        t0 = time.time()
        m.fit(Xtr, tr["type"])
        times[name] = time.time() - t0
        preds[name] = {s: m.predict(X[s]) for s in SPLITS}
        if hasattr(m, "predict_proba"):
            probas[name] = {s: (m.predict_proba(X[s]), list(m.classes_)) for s in SPLITS}
        print(name, "trained in", round(times[name]), "s")

    # 表データのみ
    t0 = time.time()
    gb = lgb.LGBMClassifier(n_estimators=300, learning_rate=0.05, num_leaves=63,
                            random_state=SEED, verbose=-1)
    gb.fit(tabular_features(tr), tr["type"])
    times["tabular_gbdt"] = time.time() - t0
    preds["tabular_gbdt"] = {s: gb.predict(tabular_features(data[s])) for s in SPLITS}
    probas["tabular_gbdt"] = {s: (gb.predict_proba(tabular_features(data[s])), list(gb.classes_)) for s in SPLITS}

    # 評価
    results = {"train_size": len(tr), "train_time_sec": {k: round(v, 1) for k, v in times.items()},
               "rule_coverage_test": round(rules.coverage(data["test"]["text"]), 4), "models": {}}
    for name in preds:
        results["models"][name] = {}
        for s in SPLITS:
            y = data[s]["type"].values
            p, c = probas.get(name, {}).get(s, (None, None))
            r = evaluate(y, preds[name][s], severe, proba=p, classes=c)
            if s == "test":
                r["macro_f1_ci95"] = bootstrap_ci(y, preds[name][s], "macro_f1", n_boot=300)
            results["models"][name][s] = r
    yt = data["test"]["type"].values
    results["mcnemar_test"] = {
        "tfidf_lr_vs_rule": mcnemar(yt, preds["tfidf_lr"]["test"], preds["rule"]["test"]),
        "tfidf_lr_vs_tfidf_svm": mcnemar(yt, preds["tfidf_lr"]["test"], preds["tfidf_svm"]["test"]),
        "tfidf_lr_vs_tfidf_lr_bal": mcnemar(yt, preds["tfidf_lr"]["test"], preds["tfidf_lr_bal"]["test"]),
    }
    (RESULTS / "baselines_metrics.json").write_text(json.dumps(results, ensure_ascii=False, indent=2))

    # 予測の保存（誤り分析用、公開しない）
    for s in SPLITS:
        out = data[s][["year", "text", "type"]].copy()
        for name in preds:
            out[f"pred_{name}"] = preds[name][s]
        out.to_csv(OUTPUTS / f"preds_{s}.csv.gz", index=False)

    write_table(results)


def write_table(results):
    rows = ["| モデル | 検証 マクロF1 | テスト 正解率 | テスト マクロF1 (95%CI) | テスト 重大型マクロ再現率 | 重大災害テスト 正解率 | 重大災害テスト 見逃し率 | 確認負担(重大型90%) |",
            "|---|---|---|---|---|---|---|---|"]
    for name, r in results["models"].items():
        v, t, f = r["valid"], r["test"], r["fatal_test"]
        ci = t.get("macro_f1_ci95", ("", ""))
        rb = t.get("review_burden", {}).get("flag_fraction", "")
        rows.append(f"| {name} | {v['macro_f1']:.3f} | {t['accuracy']:.3f} | {t['macro_f1']:.3f} ({ci[0]:.3f}–{ci[1]:.3f}) | "
                    f"{t['severe_macro_recall']:.3f} | {f['accuracy']:.3f} | {f['severe_miss_rate']:.3f} | "
                    f"{rb if rb == '' else f'{rb:.1%}'} |")
    md = "# ベースラインの評価結果\n\n" + "\n".join(rows) + "\n\n"
    md += f"- 学習データ: {results['train_size']:,}件（死傷CSV 2006〜2014年）\n"
    md += f"- キーワードルールがどれかに当たった文の割合（テスト）: {results['rule_coverage_test']:.1%}\n"
    md += "- 確認負担：重大型の確率の合計が高い順に人が確認するとき、テスト中の重大型の事例の90%を拾うのに確認が必要な報告の割合（確率を出せるモデルのみ）\n"
    md += "- マクネマー検定（テスト）:\n"
    for k, v in results["mcnemar_test"].items():
        md += f"  - {k}: 左だけ正解 {v['only_a_correct']}件 / 右だけ正解 {v['only_b_correct']}件, p={v['p_value']:.2e}\n"
    md += "\n## 型別の再現率（テスト）\n\n| 事故の型 | 件数 | " + " | ".join(results["models"]) + " |\n|---|---|" + "---|" * len(results["models"]) + "\n"
    any_model = next(iter(results["models"].values()))["test"]["per_class"]
    for lab in sorted(any_model, key=lambda l: -any_model[l]["support"]):
        cells = [f"{results['models'][m]['test']['per_class'].get(lab, {}).get('recall', 0):.2f}" for m in results["models"]]
        rows_md = f"| {lab} | {any_model[lab]['support']} | " + " | ".join(cells) + " |"
        md += rows_md + "\n"
    (RESULTS / "baselines_table.md").write_text(md)
    print(md)


if __name__ == "__main__":
    main()
