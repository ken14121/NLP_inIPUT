"""探索的データ分析（EDA）。図は results/figures/、要点の数値は results/eda_summary.md に出力する。

図（集計値のみで、元の文章は含まない）
  fig1_fatal_yearly.png          死亡災害の年次推移（1991〜2024）
  fig2_type_share.png            事故の型の割合：死傷 vs 死亡（2006〜2017）
  fig3_death_rate.png            事故の型ごとの推計死亡率（重大型を色分け）
  fig4_industry_type_heatmap.png 業種×事故の型（死傷、業種ごとの割合）
  fig5_age_type.png              年齢層ごとの主な事故の型の割合（死傷）
  fig6_text_length.png           災害状況の文字数の分布
使い方: python src/eda.py （先に preprocess.py と risk.py を実行）
"""
import json

import matplotlib
import matplotlib.ticker
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from matplotlib import font_manager
from scipy.stats import chi2_contingency

from config import EXCLUDED_TYPES, FIGURES, PROCESSED, RESULTS, RISK_YEARS

# 日本語フォント（環境にあるものを使う。Colab等では Noto Sans CJK JP などを入れて指定）
for cand in ["/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
             "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc"]:
    try:
        font_manager.fontManager.addfont(cand)
        plt.rcParams["font.family"] = font_manager.FontProperties(fname=cand).get_name()
        break
    except Exception:
        continue

# 配色（dataviz スキルの既定パレット：カテゴリは固定順、連続量は青の単色ランプ）
BLUE, ORANGE = "#257de0", "#f47230"
TEXT, TEXT2, GRID = "#191919", "#666666", "#e6e6e6"
plt.rcParams.update({
    "axes.edgecolor": GRID, "axes.labelcolor": TEXT2, "xtick.color": TEXT2, "ytick.color": TEXT2,
    "axes.grid": True, "grid.color": GRID, "grid.linewidth": 0.8, "axes.axisbelow": True,
    "axes.spines.top": False, "axes.spines.right": False, "figure.dpi": 150,
    "axes.titlesize": 12, "axes.titlecolor": TEXT, "font.size": 9, "axes.unicode_minus": False,
})
SOURCE = "出典：厚生労働省「職場のあんぜんサイト」死亡災害データベース、労働安全衛生総合研究所「労働災害データベースCSV」をもとに作成"


def save(fig, name, src_y=-0.02):
    fig.text(0.01, src_y, SOURCE, fontsize=6, color=TEXT2)
    fig.savefig(FIGURES / name, bbox_inches="tight")
    plt.close(fig)


def cramers_v(table: pd.DataFrame) -> float:
    chi2, _, _, _ = chi2_contingency(table)
    n = table.values.sum()
    return float(np.sqrt(chi2 / (n * (min(table.shape) - 1))))


def main():
    FIGURES.mkdir(parents=True, exist_ok=True)
    inj = pd.read_csv(PROCESSED / "injury_all.csv.gz")
    fat = pd.read_csv(PROCESSED / "fatal_all.csv.gz")
    risk = pd.read_csv(RESULTS / "risk_by_type.csv", index_col=0)
    severe = json.loads((RESULTS / "severe_types.json").read_text())["severe_types"]
    S = {}

    # 1. 死亡災害の年次推移
    y = fat.groupby("year").size()
    fig, ax = plt.subplots(figsize=(7, 3))
    ax.plot(y.index, y.values, color=BLUE, lw=2)
    ax.set_title("死亡災害の件数の推移（死亡災害データベースの収録件数）", loc="left")
    ax.set_ylim(0, y.max() * 1.1)
    for yr in [y.index.min(), y.index.max()]:
        ax.annotate(f"{y[yr]:,}", (yr, y[yr]), textcoords="offset points", xytext=(0, 6), ha="center", color=TEXT)
    save(fig, "fig1_fatal_yearly.png")
    S["fatal_yearly_first_last"] = {int(y.index.min()): int(y.iloc[0]), int(y.index.max()): int(y.iloc[-1])}

    # 2. 事故の型の割合：死傷 vs 死亡（同じ期間）
    i2 = inj[inj.year.isin(RISK_YEARS) & ~inj.type_code.isin(EXCLUDED_TYPES)]
    f2 = fat[fat.year.isin(RISK_YEARS) & ~fat.type_code.isin(EXCLUDED_TYPES)]
    share = pd.DataFrame({"死傷（休業4日以上）": i2.type.value_counts(normalize=True) * 100,
                          "死亡": f2.type.value_counts(normalize=True) * 100}).fillna(0)
    share = share.sort_values("死傷（休業4日以上）")
    fig, ax = plt.subplots(figsize=(7, 6))
    ypos = np.arange(len(share))
    ax.barh(ypos + 0.2, share.iloc[:, 0], height=0.38, color=BLUE, label=share.columns[0])
    ax.barh(ypos - 0.2, share.iloc[:, 1], height=0.38, color=ORANGE, label=share.columns[1])
    ax.set_yticks(ypos, share.index)
    ax.set_xlabel("割合（%）")
    ax.set_title("事故の型の割合：死傷と死亡でまったく違う（2006〜2017年）", loc="left")
    ax.legend(loc="lower right", frameon=False)
    for t in ["転倒", "墜落、転落", "交通事故（道路）", "動作の反動、無理な動作"]:
        k = list(share.index).index(t)
        ax.text(share.iloc[k, 0] + 0.4, k + 0.2, f"{share.iloc[k, 0]:.1f}", va="center", color=TEXT, fontsize=7)
        ax.text(share.iloc[k, 1] + 0.4, k - 0.2, f"{share.iloc[k, 1]:.1f}", va="center", color=TEXT, fontsize=7)
    ax.grid(axis="y", visible=False)
    save(fig, "fig2_type_share.png")
    S["share_injury_vs_fatal_pct"] = share.round(2).to_dict()

    # 3. 推計死亡率
    r = risk[risk["対象"]].sort_values("推計死亡率_%")
    fig, ax = plt.subplots(figsize=(7, 6))
    colors = [ORANGE if t in severe else BLUE for t in r.index]
    ax.barh(r.index, r["推計死亡率_%"], color=colors, height=0.6)
    ax.set_xscale("log")
    ax.set_xlabel("推計死亡率（%、対数目盛）＝ 死亡件数 ÷（死傷CSV件数×4）")
    th = json.loads((RESULTS / "severe_types.json").read_text())["threshold_pct"]
    ax.axvline(th, color=TEXT2, lw=1, ls="--")
    ax.text(th * 1.1, len(r) - 0.4, f"全体平均 {th:.2f}%", color=TEXT2, fontsize=7)
    ax.xaxis.set_major_formatter(matplotlib.ticker.FuncFormatter(lambda v, _: f"{v:g}"))
    for k, (t, v) in enumerate(r["推計死亡率_%"].items()):
        ax.text(v * 1.15, k, f"{v:.2f}%", va="center", fontsize=7, color=TEXT)
    from matplotlib.patches import Patch
    ax.legend(handles=[Patch(color=ORANGE, label="重大型（全体平均以上）"), Patch(color=BLUE, label="それ以外")],
              loc="lower right", frameon=False)
    ax.set_title("事故の型ごとの推計死亡率（2006〜2017年）", loc="left")
    ax.grid(axis="y", visible=False)
    save(fig, "fig3_death_rate.png")

    # 4. 業種×事故の型（死傷、行ごとの割合）
    i4 = inj[~inj.type_code.isin(EXCLUDED_TYPES)]
    top_ind = i4.ind_l.value_counts().head(10).index
    top_type = i4.type.value_counts().head(10).index
    ct = pd.crosstab(i4[i4.ind_l.isin(top_ind)].ind_l, i4[i4.ind_l.isin(top_ind)].type)
    S["industry_type_cramers_v"] = round(cramers_v(ct), 3)
    pct = ct[top_type].div(ct.sum(axis=1), axis=0).loc[top_ind] * 100
    fig, ax = plt.subplots(figsize=(9, 4.8))
    im = ax.imshow(pct.values, cmap=matplotlib.colors.LinearSegmentedColormap.from_list(
        "blue", ["#f4f8fd", "#9dc8f7", "#257de0", "#0e3d7e"]), aspect="auto")
    ax.set_xticks(range(len(top_type)), top_type, rotation=40, ha="right")
    ax.set_yticks(range(len(top_ind)), top_ind)
    for a in range(pct.shape[0]):
        for b in range(pct.shape[1]):
            v = pct.values[a, b]
            ax.text(b, a, f"{v:.0f}", ha="center", va="center", fontsize=7,
                    color="white" if v > pct.values.max() * 0.55 else TEXT)
    ax.grid(False)
    fig.colorbar(im, ax=ax, label="業種内の割合（%）", shrink=0.8)
    ax.set_title(f"業種ごとの事故の型の割合（死傷、上位10業種×上位10型）  Cramér's V = {S['industry_type_cramers_v']}", loc="left")
    save(fig, "fig4_industry_type_heatmap.png", src_y=-0.2)

    # 5. 年齢層×事故の型（死傷）
    i5 = i4[i4.age.notna() & (i4.age >= 15) & (i4.age <= 99)].copy()
    bins = [15, 20, 30, 40, 50, 60, 70, 100]
    labels = ["15-19", "20代", "30代", "40代", "50代", "60代", "70以上"]
    i5["age_band"] = pd.cut(i5.age, bins=bins, labels=labels, right=False)
    ct5 = pd.crosstab(i5.age_band, i5.type, normalize="index") * 100
    show = ["転倒", "墜落、転落", "動作の反動、無理な動作", "はさまれ、巻き込まれ"]
    palette = [BLUE, ORANGE, "#00b894", "#f2a600"]
    fig, ax = plt.subplots(figsize=(7, 3.6))
    for t, c in zip(show, palette):
        ax.plot(labels, ct5[t].values, color=c, lw=2, marker="o", ms=4, label=t)
        ax.text(len(labels) - 1 + 0.1, ct5[t].values[-1], t, color=TEXT, fontsize=7, va="center")
    ax.set_ylabel("年齢層内の割合（%）")
    ax.set_title("年齢層ごとの主な事故の型（死傷）：高齢ほど転倒が増える", loc="left")
    ax.legend(frameon=False, fontsize=7, loc="upper left")
    ax.set_xlim(-0.3, len(labels) + 1.2)
    save(fig, "fig5_age_type.png")
    S["age_band_share_pct"] = ct5[show].round(1).to_dict()
    S["age_missing_rate"] = round(float(inj.age.isna().mean()), 4)

    # 6. 文字数
    fig, ax = plt.subplots(figsize=(7, 3))
    bins_len = np.arange(0, 320, 10)
    ax.hist(inj.n_chars.clip(upper=310), bins=bins_len, color=BLUE, alpha=0.85, label="死傷", density=True)
    ax.hist(fat.n_chars.clip(upper=310), bins=bins_len, color=ORANGE, alpha=0.6, label="死亡", density=True)
    ax.set_xlabel("災害状況の文字数（310以上はまとめて表示）")
    ax.set_ylabel("密度")
    ax.legend(frameon=False)
    ax.set_title("災害状況の文章の長さ", loc="left")
    save(fig, "fig6_text_length.png")
    S["n_chars"] = {"injury": inj.n_chars.describe().round(1).to_dict(), "fatal": fat.n_chars.describe().round(1).to_dict()}

    # 転倒の割合の年次推移（死傷）
    tr = i4.groupby("year").type.apply(lambda s: (s == "転倒").mean() * 100).round(2)
    S["fall_share_by_year_pct"] = tr.to_dict()

    write_summary(S, risk, severe)


def write_summary(S, risk, severe):
    sh = S["share_injury_vs_fatal_pct"]
    inj_s, fat_s = sh["死傷（休業4日以上）"], sh["死亡"]
    md = ["# 探索的データ分析の要点", "",
          "図は `results/figures/`。数値はすべて集計値（元の文章は含まない）。", "",
          "## 1. 死亡災害は30年余りで約3分の1に減少",
          f"- 死亡災害データベースの収録件数：{list(S['fatal_yearly_first_last'].items())[0][0]}年 {list(S['fatal_yearly_first_last'].values())[0]:,}件 → "
          f"{list(S['fatal_yearly_first_last'].items())[1][0]}年 {list(S['fatal_yearly_first_last'].values())[1]:,}件（fig1）", "",
          "## 2. よく起きる事故と、命に関わる事故は違う（2006〜2017年、その他・分類不能を除く）",
          "| 事故の型 | 死傷に占める割合 | 死亡に占める割合 |", "|---|---|---|"]
    for t in sorted(inj_s, key=lambda k: -inj_s[k]):
        md.append(f"| {t} | {inj_s[t]:.1f}% | {fat_s.get(t, 0):.1f}% |")
    md += ["", "## 3. 推計死亡率と重大型（fig3）",
           f"- 重大型（推計死亡率が全体平均以上）：{'、'.join(severe)}",
           f"- 墜落・転落 {risk.loc['墜落、転落','推計死亡率_%']:.2f}% は 転倒 {risk.loc['転倒','推計死亡率_%']:.2f}% の約{risk.loc['墜落、転落','推計死亡率_%']/risk.loc['転倒','推計死亡率_%']:.0f}倍",
           "", "## 4. 業種によって事故の型の傾向が違う（fig4）",
           f"- 上位10業種×事故の型のクラメールの連関係数 V = {S['industry_type_cramers_v']}（0〜1、大きいほど関連が強い）",
           "- 表データ（業種など）だけでもある程度は予測できるが、型を決めるのは文章の中身。baselines の tabular_gbdt と比較する",
           "", "## 5. 年齢が上がるほど転倒の割合が増える（fig5）"]
    ab = S["age_band_share_pct"]
    md.append("| 年齢層 | " + " | ".join(ab) + " |")
    md.append("|---|" + "---|" * len(ab))
    for band in next(iter(ab.values())):
        md.append(f"| {band} | " + " | ".join(f"{ab[t][band]:.1f}%" for t in ab) + " |")
    md.append(f"- 年齢の欠損率：{S['age_missing_rate']:.1%}")
    md += ["", "## 6. 文章の長さ（fig6）",
           f"- 死傷：平均 {S['n_chars']['injury']['mean']}文字、中央値 {S['n_chars']['injury']['50%']}文字、最大 {S['n_chars']['injury']['max']:.0f}文字",
           f"- 死亡：平均 {S['n_chars']['fatal']['mean']}文字、中央値 {S['n_chars']['fatal']['50%']}文字、最大 {S['n_chars']['fatal']['max']:.0f}文字",
           "- BERT系モデルの最大長は256トークン程度で十分（長文対応が必須ではない）",
           "", "## 7. 転倒の割合の推移（死傷）",
           "- " + "、".join(f"{k}年 {v}%" for k, v in S["fall_share_by_year_pct"].items()),
           "- 年によって分布が変わる → 時間で分けた評価（古い年で学習し新しい年でテスト）が必要"]
    (RESULTS / "eda_summary.md").write_text("\n".join(md) + "\n")
    (RESULTS / "eda_stats.json").write_text(json.dumps(S, ensure_ascii=False, indent=2, default=str))
    print("\n".join(md))


if __name__ == "__main__":
    main()
