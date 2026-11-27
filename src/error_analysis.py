"""誤り分析：どの型とどの型を取り違えやすいかを集計し、混同行列の図を作る。

使い方:
  python src/error_analysis.py --model tfidf_lr          # baselines.py の予測（outputs/preds_test.csv.gz）
  python src/error_analysis.py --bert_run mbert130m_ce_s42  # train_bert.py の予測（outputs/<run>/preds_test.csv.gz）

出力
  results/confusion_<name>.png         混同行列（行ごとの割合、集計値のみ）
  results/top_confusions_<name>.md     取り違えの多い組み合わせ（件数のみ）
  outputs/error_examples_<name>.csv    取り違えの実例（文章を含むため公開しない）
"""
import argparse

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

import eda  # noqa: F401  日本語フォントと配色の設定を流用
from config import FIGURES, LABEL_NAMES, OUTPUTS, RESULTS
from metrics import confusion, load_severe


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--model", help="baselines の列名（pred_<model>）")
    p.add_argument("--bert_run")
    p.add_argument("--split", default="test")
    a = p.parse_args()
    if a.bert_run:
        d = pd.read_csv(OUTPUTS / a.bert_run / f"preds_{a.split}.csv.gz")
        pred_col, name = "pred", f"{a.bert_run}_{a.split}"
    else:
        d = pd.read_csv(OUTPUTS / f"preds_{a.split}.csv.gz")
        pred_col, name = f"pred_{a.model}", f"{a.model}_{a.split}"

    labels, cm = confusion(d["type"], d[pred_col], LABEL_NAMES)
    rows = cm.sum(axis=1, keepdims=True)
    pct = np.divide(cm, rows, out=np.zeros_like(cm, dtype=float), where=rows > 0) * 100

    fig, ax = plt.subplots(figsize=(9, 8))
    im = ax.imshow(pct, cmap=matplotlib.colors.LinearSegmentedColormap.from_list(
        "blue", ["#f4f8fd", "#9dc8f7", "#257de0", "#0e3d7e"]), vmin=0, vmax=100)
    ax.set_xticks(range(len(labels)), labels, rotation=60, ha="right", fontsize=7)
    ax.set_yticks(range(len(labels)), labels, fontsize=7)
    ax.set_xlabel("予測")
    ax.set_ylabel("正解")
    for i in range(len(labels)):
        for j in range(len(labels)):
            if pct[i, j] >= 5:
                ax.text(j, i, f"{pct[i, j]:.0f}", ha="center", va="center", fontsize=6,
                        color="white" if pct[i, j] > 55 else "#191919")
    ax.grid(False)
    fig.colorbar(im, ax=ax, label="正解の型ごとの割合（%）", shrink=0.7)
    ax.set_title(f"混同行列：{name}", loc="left")
    fig.savefig(FIGURES / f"confusion_{name}.png", bbox_inches="tight", dpi=150)
    plt.close(fig)

    severe = set(load_severe())
    pairs = []
    for i, t in enumerate(labels):
        for j, pr in enumerate(labels):
            if i != j and cm[i, j] > 0:
                pairs.append((t, pr, int(cm[i, j]), pct[i, j], t in severe and pr not in severe))
    pairs.sort(key=lambda x: -x[2])
    md = [f"# 取り違えの多い組み合わせ（{name}）", "",
          "| 正解 | 予測 | 件数 | 正解の型のうちの割合 | 重大型の見逃し |", "|---|---|---|---|---|"]
    md += [f"| {t} | {pr} | {n} | {r:.1f}% | {'○' if miss else ''} |" for t, pr, n, r, miss in pairs[:25]]
    (RESULTS / f"top_confusions_{name}.md").write_text("\n".join(md) + "\n")
    print("\n".join(md))

    err = d[d["type"] != d[pred_col]]
    ex = err.groupby(["type", pred_col]).head(5)
    ex.to_csv(OUTPUTS / f"error_examples_{name}.csv", index=False)


if __name__ == "__main__":
    main()
