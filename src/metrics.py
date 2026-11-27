"""評価指標。docs/evaluation_plan.md の定義を実装したもの。

主指標
  1. マクロF1                      全クラスを平等に扱った総合精度
  2. 重大型のマクロ再現率          重大型（results/severe_types.json）ごとの再現率の平均
  3. 重大災害テストの正解率・見逃し率
     見逃し率 = 正解が重大型の事例のうち、重大型以外の型に予測した割合
補助
  正解率、型別の適合率・再現率・F1、混同行列
  確認負担：重大型の確率の合計で並べ、重大型の事例を target_recall 拾うために
            人が確認する必要がある報告の割合
信頼性
  ブートストラップ95%信頼区間、マクネマー検定
"""
import json

import numpy as np
from scipy.stats import binomtest, chi2
from sklearn.metrics import (accuracy_score, confusion_matrix, f1_score,
                             precision_recall_fscore_support)

from config import LABEL_NAMES, RESULTS


def load_severe() -> list[str]:
    return json.loads((RESULTS / "severe_types.json").read_text())["severe_types"]


def evaluate(y_true, y_pred, severe=None, labels=LABEL_NAMES, proba=None, classes=None,
             target_recall=0.9) -> dict:
    y_true, y_pred = np.asarray(y_true), np.asarray(y_pred)
    severe = load_severe() if severe is None else severe
    present = [l for l in labels if (y_true == l).any()]
    p, r, f, s = precision_recall_fscore_support(y_true, y_pred, labels=present, zero_division=0)
    per_class = {l: {"precision": round(float(p[i]), 4), "recall": round(float(r[i]), 4),
                     "f1": round(float(f[i]), 4), "support": int(s[i])} for i, l in enumerate(present)}
    sev_present = [l for l in severe if l in per_class]
    is_sev_true = np.isin(y_true, severe)
    is_sev_pred = np.isin(y_pred, severe)
    out = {
        "n": int(len(y_true)),
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "macro_f1": round(float(f1_score(y_true, y_pred, labels=present, average="macro", zero_division=0)), 4),
        "severe_macro_recall": round(float(np.mean([per_class[l]["recall"] for l in sev_present])), 4) if sev_present else None,
        # 重大型の事例を「重大型のどれか」と予測できた割合（型の取り違えは問わない）と、その逆の見逃し率
        "severe_detect_recall": round(float(is_sev_pred[is_sev_true].mean()), 4) if is_sev_true.any() else None,
        "severe_miss_rate": round(float((~is_sev_pred[is_sev_true]).mean()), 4) if is_sev_true.any() else None,
        "per_class": per_class,
    }
    if proba is not None and classes is not None:
        out["review_burden"] = review_burden(y_true, proba, classes, severe, target_recall)
    return out


def review_burden(y_true, proba, classes, severe, target_recall=0.9) -> dict:
    """重大型の確率の合計を危険スコアとし、重大型の事例を target_recall 以上拾う最小の確認割合。"""
    idx = [i for i, c in enumerate(classes) if c in severe]
    score = np.asarray(proba)[:, idx].sum(axis=1)
    is_sev = np.isin(np.asarray(y_true), severe)
    order = np.argsort(-score)
    hits = np.cumsum(is_sev[order])
    k = int(np.searchsorted(hits, target_recall * is_sev.sum()) + 1)
    return {"target_recall": target_recall, "flag_fraction": round(k / len(score), 4),
            "threshold": round(float(score[order][k - 1]), 4)}


def confusion(y_true, y_pred, labels=LABEL_NAMES):
    present = [l for l in labels if (np.asarray(y_true) == l).any() or (np.asarray(y_pred) == l).any()]
    return present, confusion_matrix(y_true, y_pred, labels=present)


def bootstrap_ci(y_true, y_pred, metric="macro_f1", n_boot=1000, seed=0, labels=LABEL_NAMES):
    """事例を復元抽出して指標を計算し直し、95%信頼区間を返す。"""
    y_true, y_pred = np.asarray(y_true), np.asarray(y_pred)
    rng = np.random.default_rng(seed)
    present = [l for l in labels if (y_true == l).any()]
    fn = {"macro_f1": lambda a, b: f1_score(a, b, labels=present, average="macro", zero_division=0),
          "accuracy": accuracy_score}[metric]
    vals = []
    for _ in range(n_boot):
        i = rng.integers(0, len(y_true), len(y_true))
        vals.append(fn(y_true[i], y_pred[i]))
    lo, hi = np.percentile(vals, [2.5, 97.5])
    return round(float(lo), 4), round(float(hi), 4)


def mcnemar(y_true, pred_a, pred_b) -> dict:
    """同じテストデータでの2モデルの正誤の差を検定する（b: Aだけ正解, c: Bだけ正解）。"""
    y_true = np.asarray(y_true)
    a_ok, b_ok = np.asarray(pred_a) == y_true, np.asarray(pred_b) == y_true
    b, c = int((a_ok & ~b_ok).sum()), int((~a_ok & b_ok).sum())
    if b + c < 25:
        p = binomtest(b, b + c, 0.5).pvalue if b + c > 0 else 1.0
    else:
        stat = (abs(b - c) - 1) ** 2 / (b + c)
        p = float(chi2.sf(stat, 1))
    return {"only_a_correct": b, "only_b_correct": c, "p_value": float(p)}
