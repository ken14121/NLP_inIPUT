# BERTを用いた労働災害報告文の事故の型分類と重大災害の見逃し低減

東京国際工科専門職大学「人工知能応用」の個人研究（2026年度後期）。

労働災害の報告書に書かれた「災害状況」の文章から、事故の型（墜落・転落、転倒、はさまれ・巻き込まれ など19種類）を自動で分類する。
件数は少ないが死亡につながりやすい型（重大型）を見逃さないことを重視して評価する。

## 背景（データで確認したこと）

- よく起きる事故と、命に関わる事故は違う。2006〜2017年では、転倒は死傷の21.4%で最多だが死亡では2.7%。墜落・転落は死亡の26.9%を占める（`results/eda_summary.md`）。
- 推計死亡率は墜落・転落1.34%、転倒0.11%で約12倍（`results/risk_by_type.csv`）。
- 事故の型は単語ではなく「誰が・何が・どこから・どう動いたか」で決まる。キーワードルールでは分類しきれない（`results/baselines_table.md`）。

## ディレクトリ

```
src/
  config.py      パス・分割年・ラベルの設定
  download.py    元データのダウンロード
  preprocess.py  前処理（表記ゆれの統一、重複の除去、年による分割）
  risk.py        事故の型ごとの推計死亡率と重大型の決定
  eda.py         探索的データ分析（図と要点）
  rules.py       キーワードルール（比較用）
  baselines.py   ベースライン（多数派、ルール、TF-IDF、表データのLightGBM）
  metrics.py     評価指標（マクロF1、重大型の再現率、見逃し率、確認負担、信頼区間、検定）
  train_bert.py  BERT系モデルのファインチューニング（Colab用、--resume で途中から再開）
  error_analysis.py  取り違えの集計と混同行列
  plot_results.py    モデルの比較図（発表用）
notebooks/
  colab_train_bert.ipynb  Colab で BERT を学習する手順
docs/
  data_sources.md              データの出典・URL・利用条件
  data_dictionary.md           前処理後の列と分割
  accident_type_definitions.md 事故の型の定義
  evaluation_plan.md           評価方法
  midterm_presentation.md      中間発表の構成案
  progress_and_next.md         進捗と次にやること
results/   集計値と図（公開してよいもの）
data/      元データ・加工データ（.gitignore で除外、公開しない）
outputs/   モデル・予測結果（文章を含むため .gitignore で除外）
```

## 実行手順

```bash
pip install pandas scikit-learn lightgbm matplotlib openpyxl xlrd scipy
cd src
python download.py     # 元データの取得（約200MB）
python preprocess.py   # 前処理と分割
python risk.py         # 推計死亡率と重大型
python eda.py          # 図と要点
python baselines.py    # ベースライン（CPUで1時間程度）
```

BERT系モデルの学習は GPU が必要なので `notebooks/colab_train_bert.ipynb` を Google Colab で実行する。

## データ

- 厚生労働省「職場のあんぜんサイト」死亡災害データベース https://anzeninfo.mhlw.go.jp/anzen_pg/SIB_FND.html
- 労働安全衛生総合研究所「労働災害データベースCSVデータの公開について」 https://www.jniosh.johas.go.jp/publication/houkoku/houkoku_2022_01.html

利用条件の確認が取れるまで、元データと加工データはこのリポジトリに含めない。詳しくは `docs/data_sources.md`。

## 使用モデルとライセンス

| モデル | ライセンス |
|---|---|
| sbintuitions/modernbert-ja-130m（本命） | MIT |
| tohoku-nlp/bert-base-japanese-v3（比較） | Apache 2.0 |
| cl-nagoya/ruri-v3（類似事例検索、予定） | Apache 2.0 |

ソフトウェア：PyTorch（BSD）、Transformers（Apache 2.0）、scikit-learn（BSD）、LightGBM（MIT）、pandas（BSD）、matplotlib（PSFベース）
