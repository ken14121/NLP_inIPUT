"""パスと実験条件の設定。"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW_FATAL = ROOT / "data/raw/mhlw_sibou"      # 職場のあんぜんサイト 死亡災害データベース（Excel）
RAW_INJURY = ROOT / "data/raw/jniosh"         # 労働安全衛生総合研究所 労働災害データベースCSV
PROCESSED = ROOT / "data/processed"
OUTPUTS = ROOT / "outputs"                    # 予測結果など（元の文章を含むので公開しない）
RESULTS = ROOT / "results"                    # 集計値・図（公開してよいもの）
FIGURES = RESULTS / "figures"

# データ分割（年で分ける）
TRAIN_YEARS = range(2006, 2015)   # 2006〜2014 学習
VALID_YEARS = range(2015, 2016)   # 2015      検証（調整用）
TEST_YEARS = range(2016, 2018)    # 2016〜2017 主テスト
FATAL_TEST_YEARS = range(2018, 2025)  # 死亡災害DB 2018〜2024 重大災害テスト（学習期間と重ならない）
RISK_YEARS = range(2006, 2018)    # 危険度の算出に使う年（死亡DBと死傷CSVが重なる期間）

INJURY_SAMPLING_FACTOR = 4        # 死傷DBは各年約1/4の無作為抽出 → 4倍して全体を推計

# 事故の型（JNIOSHコード表「表5 事故の型」に準拠）
ACCIDENT_TYPES = {
    1: "墜落、転落", 2: "転倒", 3: "激突", 4: "飛来、落下", 5: "崩壊、倒壊",
    6: "激突され", 7: "はさまれ、巻き込まれ", 8: "切れ、こすれ", 9: "踏み抜き",
    10: "おぼれ", 11: "高温・低温の物との接触", 12: "有害物等との接触", 13: "感電",
    14: "爆発", 15: "破裂", 16: "火災", 17: "交通事故（道路）", 18: "交通事故（その他）",
    19: "動作の反動、無理な動作", 90: "その他", 99: "分類不能",
}
EXCLUDED_TYPES = {90, 99}          # 学習・評価から除く（その他、分類不能）
LABEL_CODES = [c for c in ACCIDENT_TYPES if c not in EXCLUDED_TYPES]
LABEL_NAMES = [ACCIDENT_TYPES[c] for c in LABEL_CODES]

SEED = 42
