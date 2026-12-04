"""モデルの比較図（発表スライド用）。

results/baselines_metrics.json と、あれば results/bert_*.json を読み、
主テストのマクロF1・重大型マクロ再現率と、重大災害テストの見逃し率を横に並べる。
BERT の結果ファイルが増えれば、このスクリプトを実行し直すだけで図に加わる。

出力: results/figures/fig7_model_comparison.png（集計値のみ、公開可）
使い方: python src/plot_results.py
"""
import json

import matplotlib.pyplot as plt

from config import FIGURES, RESULTS
from eda import BLUE, GRID, TEXT, TEXT2, save

# 図に載せるベースライン（多数派は参考にならないので省く）と表示名
BASELINES = {
    "rule": "キーワードルール",
    "tabular_gbdt": "表データのみ（LightGBM）",
    "tfidf_svm": "TF-IDF＋線形SVM",
    "tfidf_lr": "TF-IDF＋ロジスティック回帰",
    "tfidf_lr_bal": "TF-IDF＋ロジスティック回帰（クラス重み）",
}
MUTED = "#b8c4d6"   # 主役以外の棒（主役は BLUE）
MODEL_NAMES = {"sbintuitions/modernbert-ja-130m": "ModernBERT-ja-130m", "tohoku-nlp/bert-base-japanese-v3": "東北大BERT v3"}
LOSS_NAMES = {"ce": "交差エントロピー", "weighted_ce": "クラス重み", "focal": "Focal Loss"}


def bert_label(r):
    a = r.get("args", {})
    name = MODEL_NAMES.get(a.get("model"), a.get("model", r["run_name"]))
    return f"{name}（{LOSS_NAMES.get(a.get('loss'), a.get('loss'))}・seed {a.get('seed')}）"


def load_rows():
    base = json.loads((RESULTS / "baselines_metrics.json").read_text())["models"]
    rows = [(label, base[k]) for k, label in BASELINES.items()]
    for f in sorted(RESULTS.glob("bert_*.json")):
        r = json.loads(f.read_text())
        if r.get("args", {}).get("sample_frac", 1.0) < 1 or r.get("args", {}).get("eval_limit", 0):
            continue  # 動作確認用の小さい実行は載せない
        rows.append((bert_label(r), {s: r[s] for s in ["test", "fatal_test"]}))
    return rows


def main():
    rows = load_rows()
    names = [n for n, _ in rows]
    panels = [
        ("マクロF1（主テスト）", lambda r: r["test"]["macro_f1"], "高いほど良い"),
        ("重大型のマクロ再現率（主テスト）", lambda r: r["test"]["severe_macro_recall"], "高いほど良い"),
        ("見逃し率（重大災害テスト）", lambda r: r["fatal_test"]["severe_miss_rate"], "低いほど良い"),
    ]
    # 主役：マクロF1が最も高いモデル
    best = max(range(len(rows)), key=lambda i: rows[i][1]["test"]["macro_f1"])
    colors = [BLUE if i == best else MUTED for i in range(len(rows))]

    fig, axes = plt.subplots(1, 3, figsize=(11, 0.45 * len(rows) + 1.6), sharey=True)
    ypos = list(range(len(rows)))[::-1]
    for ax, (title, get, note) in zip(axes, panels):
        vals = [get(r) for _, r in rows]
        ax.barh(ypos, vals, color=colors, height=0.6, edgecolor="white", linewidth=1)
        ax.set_xlim(0, 1.0 if max(vals) > 0.35 else 0.35)
        label_x = list(vals)
        if title.startswith("マクロF1"):
            ci = [r["test"].get("macro_f1_ci95") for _, r in rows]
            for k, (y, c) in enumerate(zip(ypos, ci)):
                if c:
                    ax.plot([c[0], c[1]], [y, y], color=TEXT, lw=1.2)
                    label_x[k] = max(label_x[k], c[1])
        for y, x, v in zip(ypos, label_x, vals):
            ax.text(x + 0.02 * ax.get_xlim()[1], y, f"{v:.3f}", va="center", fontsize=8, color=TEXT)
        ax.set_title(title, loc="left", fontsize=10)
        ax.set_xlabel(note, fontsize=8)
        ax.grid(axis="y", visible=False)
        ax.tick_params(axis="y", length=0)
    axes[0].set_yticks(ypos, names)
    fig.suptitle("事故の型の分類：モデルの比較（学習 2006〜2014年、主テスト 2016〜2017年、重大災害テスト 死亡DB 2018〜2024年）",
                 x=0.01, ha="left", fontsize=11, color=TEXT)
    fig.text(0.01, -0.06, "マクロF1の細い線は95%信頼区間（ブートストラップ）。見逃し率＝正解が重大型の死亡事例を、重大型以外の型と予測した割合",
             fontsize=7, color=TEXT2)
    fig.tight_layout()
    save(fig, "fig7_model_comparison.png", src_y=-0.10)
    print("saved", FIGURES / "fig7_model_comparison.png")


if __name__ == "__main__":
    main()
