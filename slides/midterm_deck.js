// 中間発表（12/11）資料：公的資料風デザイン × 授業の参考フォーマットの構成
//   表紙 → 背景・目的①② → 方法 → 結果（進捗報告） → まとめ・考察（実験結果の予想） → 計画 → 【補足】
// 使い方: npm install pptxgenjs の後
//   NODE_PATH=./node_modules node midterm_deck.js out.pptx
//   python fix_jpfont.py out.pptx out_fixed.pptx "BIZ UDPゴシック"   # 日本語フォントの設定
// 出力の .pptx は氏名を入れるのでコミットしない（.gitignore で除外）
const path = require("path");
const pptxgen = require("pptxgenjs");
const { applyTheme } = require(process.env.PPTX_APPLY_THEME || "/root/.claude/skills/synced/c1745fc8-ed8e-46d1-b33f-644c0b51d037_4b499a9b-7363-47da-aeae-7a4f386d1307/pptx/scripts/apply_theme.js");

const FIG = path.join(__dirname, "..", "results", "figures") + "/";
const OUT = process.argv[2] || "midterm.pptx";
const REF = "（参照日：2026年11月27日）";
const SRC_DB = "出典：厚生労働省「職場のあんぜんサイト」死亡災害データベース https://anzeninfo.mhlw.go.jp/anzen_pg/SIB_FND.html、労働安全衛生総合研究所「労働災害データベースCSVデータの公開について」https://www.jniosh.johas.go.jp/publication/houkoku/houkoku_2022_01.html " + REF + " をもとに作成";
const IMG2 = { path: FIG + "fig2_type_share.png", ratio: 876 / 1069 };
const IMG3 = { path: FIG + "fig3_death_rate.png", ratio: 876 / 1087 };

// モデルの結果（results/ の集計値）：名前, 正解率, マクロF1, CI下, CI上, 重大型再現率, 重大災害正解率, 見逃し率, 確認負担
const MODELS = [
  ["キーワードルール", 0.528, 0.394, 0.373, 0.411, 0.343, 0.543, 0.282, null],
  ["表データのみ（LightGBM）", 0.347, 0.119, 0.117, 0.121, 0.115, 0.286, 0.264, 0.794],
  ["TF-IDF＋線形SVM", 0.810, 0.581, 0.564, 0.595, 0.457, 0.772, 0.053, null],
  ["TF-IDF＋ロジスティック回帰", 0.808, 0.568, 0.552, 0.583, 0.435, 0.765, 0.052, 0.456],
  ["TF-IDF＋ロジスティック回帰（クラス重み）", 0.802, 0.640, 0.617, 0.656, 0.576, 0.748, 0.047, 0.459],
];
const BERT = ["ModernBERT-ja-130m（交差エントロピー）", 0.8387, 0.6726, 0.649, 0.6911, 0.5715, 0.8372, 0.0285, 0.4363];
const BERT_W = ["ModernBERT-ja-130m（クラス重み）", 0.8343, 0.6873, 0.6672, 0.7039, 0.6553, 0.8125, 0.0317, 0.4389];

const NOTES = {
  cover: "（5秒）タイトルを読む。",
  bg: "（22秒）労働災害の報告では、休業を含む死傷で一番多いのは転倒ですが、死亡事故では2.7%しかありません。死亡は墜落・転落と交通事故で約半分です。推計した死亡率では、墜落・転落は転倒の約12倍です。よく起きる事故と、命に関わる事故は違います。そこで、平均より死亡率が高い12種類を「重大型」としました。",
  purpose: "（20秒）似た研究に、韓国の労災事例をBERTで分類したものがありますが、言語が違い、評価も正解率が中心です。そこで本研究では、日本語の報告文から事故の型を分類するAIを自分で学習させ、重大型をどれだけ見逃さないかを、未来の年のデータで確かめます。重大な事故の見落としを減らし、対策の優先順位づけに役立てることが目的です。",
  method: "（20秒）方法は、日本語のBERTを約28万件の報告文でファインチューニングします。過去の年で学習し、新しい年でテストし、実際の死亡事故の文章でも確認します。指標はマクロF1、重大型の再現率、見逃し率の3つです。",
  result: "（30秒）進捗は予定通りです。BERTは比較対象の最も良いモデルより、マクロF1が0.64から0.67に、死亡事故の見逃し率が4.7%から2.9%に良くなりました。ただ、件数の少ない重大型の再現率は横ばいだったので、BERTにクラス重みを入れたところ、重大型の再現率が0.57から0.66に上がり、マクロF1も0.69になりました。",
  summary: "（22秒）クラス重みを入れると重大型の再現率は上がり、正解率は少し下がると予想していましたが、その通りになりました。ただ、重大型の再現率は0.66で、目標の0.8には届いていません。件数が数十件しかない型があるためと考え、Focal Lossや、重大型の確率にしきい値を設けて人が確認する方法を試します。",
  plan: "（15秒）1月15日までに、不均衡対策の比較、別の日本語BERTとの比較、検定までを終えます。最終発表までに、似た事故の事例を探す機能とデモを作ります。以上です。",
};
const f3 = (v) => v.toFixed(3);
const pct = (v) => (v * 100).toFixed(1) + "%";
const T = (s, text, o) => s.addText(text, Object.assign({ margin: 0, isTextBox: true }, o));

(async () => {
  const K = { navy: "1F3A93", ink: "1A1A1A", sub: "444444", red: "C00000", frame: "1F2C6B", pale: "E9EDF7", head: "D5DCEF", line: "8C9BC7", hi: "FFF4D6" };
  const THEME = { name: "Public Document", headFontFace: "BIZ UDPGothic", bodyFontFace: "BIZ UDPGothic",
    colors: { dk1: "1A1A1A", lt1: "FFFFFF", dk2: "1F3A93", lt2: "E9EDF7", accent1: "1F3A93", accent2: "C00000", accent3: "5B7BD5", accent4: "8C9BC7", accent5: "EFECE6", accent6: "F2B134", hlink: "1F3A93", folHlink: "6B4FA0" } };
  const p = new pptxgen();
  p.layout = "LAYOUT_WIDE";
  p.title = "労働災害報告文の事故の型分類 中間発表";
  p.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  p.defineSlideMaster({ title: "DOC", background: { color: "FFFFFF" }, objects: [] });
  let page = 0;

  const B = (t) => ({ text: t, options: { bold: true, underline: { style: "sng" } } });
  const R = (t) => ({ text: t, options: { bold: true, color: K.red, underline: { style: "sng" } } });
  const N = (t) => ({ text: t });
  const title = (s, text) => {
    page++;
    T(s, text, { x: 0.3, y: 0.18, w: 9.9, h: 0.55, fontSize: 22, bold: true, color: K.navy, valign: "middle" });
    s.addShape(p.shapes.LINE, { x: 0.3, y: 0.8, w: 12.75, h: 0, line: { color: K.navy, width: 1.5 }, objectName: "title rule" });
    s.addShape(p.shapes.RECTANGLE, { x: 10.35, y: 0.18, w: 2.7, h: 0.5, fill: { color: "FFFFFF" }, line: { color: K.red, width: 1 }, objectName: "document tag" });
    T(s, [{ text: "人工知能応用 中間発表", options: { breakLine: true } }, { text: "（2026年12月11日）資料" }], { x: 10.35, y: 0.18, w: 2.7, h: 0.5, fontSize: 9, color: K.red, align: "center", valign: "middle" });
    T(s, String(page), { x: 12.45, y: 7.08, w: 0.6, h: 0.3, fontSize: 14, color: K.ink, align: "right" });
  };
  const frame = (s, x, y, w, h, paras, fs = 13, mark = "◆ ") => {
    s.addShape(p.shapes.RECTANGLE, { x, y, w, h, fill: { color: "FFFFFF" }, line: { color: K.frame, width: 1.25 }, objectName: "frame" });
    const runs = [];
    paras.forEach((para, i) => {
      runs.push({ text: mark, options: { bold: true, color: K.ink } });
      para.forEach((r, j) => runs.push({ text: r.text, options: Object.assign({}, r.options, j === para.length - 1 && i < paras.length - 1 ? { breakLine: true } : {}) }));
    });
    T(s, runs, { x: x + 0.15, y: y + 0.08, w: w - 0.3, h: h - 0.16, fontSize: fs, color: K.ink, valign: "middle", paraSpaceAfter: 3 });
  };
  const band = (s, x, y, w, text) => {
    s.addShape(p.shapes.RECTANGLE, { x, y, w, h: 0.34, fill: { color: K.navy }, line: { color: K.navy, width: 0 }, objectName: "band " + text });
    T(s, text, { x: x + 0.12, y, w: w - 0.24, h: 0.34, fontSize: 13, bold: true, color: "FFFFFF", valign: "middle" });
  };
  const bullets = (s, x, y, w, h, items, fs = 12) => T(s, items.map((it, i) => {
    const runs = Array.isArray(it) ? it : [N(it)];
    return runs.map((r, j) => ({ text: (j === 0 ? "・" : "") + r.text, options: Object.assign({}, r.options, j === runs.length - 1 && i < items.length - 1 ? { breakLine: true } : {}) }));
  }).flat(), { x, y, w, h, fontSize: fs, color: K.ink, valign: "top", paraSpaceAfter: 4 });
  const notes = (s, lines, y) => T(s, lines.map((l, i) => ({ text: l, options: i < lines.length - 1 ? { breakLine: true } : {} })), { x: 0.3, y, w: 12.0, h: 7.05 - y + 0.02, fontSize: 9, color: K.sub, valign: "top" });
  const cell = (t, o = {}) => ({ text: t, options: Object.assign({ fontSize: 11, color: K.ink, valign: "middle" }, o) });
  const hcell = (t, o = {}) => cell(t, Object.assign({ bold: true, fill: { color: K.head }, align: "center" }, o));
  const tbl = { border: { type: "solid", pt: 0.75, color: K.line }, margin: [0.03, 0.06, 0.03, 0.06], fontFace: "BIZ UDPGothic" };

  // ---------- 表紙（参考フォーマットの記載事項：タイトル、発表開始時刻、発表順番_学籍番号_氏名（ふりがな）） ----------
  let s = p.addSlide({ masterName: "DOC" });
  s.addShape(p.shapes.RECTANGLE, { x: 11.35, y: 0.35, w: 1.6, h: 0.45, fill: { color: "FFFFFF" }, line: { color: K.ink, width: 1 }, objectName: "material number" });
  T(s, "中間発表資料", { x: 11.35, y: 0.35, w: 1.6, h: 0.45, fontSize: 12, bold: true, color: K.ink, align: "center", valign: "middle" });
  T(s, [{ text: "BERTを用いた労働災害報告文の", options: { breakLine: true } }, { text: "事故の型分類と重大災害の見逃し低減" }], { x: 0.8, y: 1.9, w: 11.5, h: 1.5, fontSize: 32, bold: true, color: K.ink, valign: "bottom" });
  s.addShape(p.shapes.LINE, { x: 0.8, y: 3.55, w: 8.6, h: 0, line: { color: K.navy, width: 3 }, objectName: "cover rule" });
  // 氏名などの個人情報はスクリプトに書かず、実行時に環境変数で渡す（例：ORDER=59 PRESENTER="氏名（ふりがな）" START_TIME=15:00）
  T(s, "発表開始時刻　" + (process.env.START_TIME || "○○:○○"), { x: 0.8, y: 3.75, w: 9, h: 0.45, fontSize: 18, bold: true, color: K.ink });
  T(s, `${process.env.ORDER || "○○"}_TK240397_${process.env.PRESENTER || "氏名（ふりがな）"}`, { x: 0.8, y: 4.25, w: 9, h: 0.45, fontSize: 18, bold: true, color: K.ink });
  T(s, "※発表順番_学籍番号_氏名（ふりがな）　／　2026年12月11日　人工知能応用（個人研究）", { x: 0.8, y: 4.8, w: 11, h: 0.35, fontSize: 12, color: K.sub });
  s.addNotes(NOTES.cover);

  // ---------- 背景・目的① 背景 ----------
  s = p.addSlide({ masterName: "DOC" });
  title(s, "背景・目的 ①　背景：よく起きる事故と命に関わる事故は違う");
  frame(s, 0.3, 0.95, 12.75, 1.75, [
    [N("労働災害の報告書には「災害状況」の文章があり、"), B("事故の型（19種類）は人が文章を読んで分類"), N("している。")],
    [N("死傷（休業4日以上）で最も多いのは"), B("転倒（21.4%）"), N("だが、死亡では2.7%。死亡は"), B("墜落・転落（26.9%）と交通事故（道路）（24.2%）で約半分"), N("。")],
    [N("推計死亡率は墜落・転落 1.34%、転倒 0.11% で"), R("約12倍"), N("。全体平均（0.89%）以上の12種類を"), B("「重大型」"), N("と定義し、見逃してはいけない型とする。")],
  ], 13);
  s.addImage({ path: IMG2.path, x: 0.35, y: 2.8, h: 3.8, w: 3.8 / IMG2.ratio, altText: "事故の型の割合を死傷と死亡で比べた横棒グラフ", objectName: "fig2" });
  s.addImage({ path: IMG3.path, x: 6.2, y: 2.8, h: 3.8, w: 3.8 / IMG3.ratio, altText: "事故の型ごとの推計死亡率の横棒グラフ（対数目盛）", objectName: "fig3" });
  T(s, [{ text: "重大型（12）", options: { bold: true, color: K.red, breakLine: true } }, { text: "おぼれ、感電、火災、爆発、交通事故（その他）、破裂、有害物等との接触、交通事故（道路）、崩壊・倒壊、激突され、墜落・転落、はさまれ・巻き込まれ" }],
    { x: 10.95, y: 2.85, w: 2.1, h: 3.7, fontSize: 10, color: K.ink, valign: "top" });
  notes(s, ["（備考）死傷＝JNIOSH CSV 2006〜2017年（各年約1/4の無作為抽出）。死亡＝死亡災害DB 2006〜2017年。割合は「その他」「分類不能」を除く19種類。推計死亡率＝死亡件数÷（死傷件数×4）。図は筆者作成。", SRC_DB], 6.65);
  s.addNotes(NOTES.bg);

  // ---------- 背景・目的② 先行研究の課題と目的 ----------
  s = p.addSlide({ masterName: "DOC" });
  title(s, "背景・目的 ②　先行研究の課題と本研究の目的");
  band(s, 0.3, 0.95, 12.75, "■ 先行研究とその課題（まだ明らかになっていないこと）");
  const rowsP = [[hcell("文献"), hcell("内容"), hcell("課題・本研究との違い")]];
  [["Song ほか（2024）", "韓国の産業災害事例 約210万件を KoBERT で事故の発生型に分類。正解率 93.1%", "韓国語。評価は正解率が中心で、件数の少ない重大な型の見逃しは評価していない"],
    ["Zhang ほか（2019）", "建設現場の事故報告（英語）をテキストマイニングと機械学習で分類", "英語・建設業のみ。BERTのような文脈を読むモデルではない"]]
    .forEach((r) => rowsP.push([cell(r[0], { bold: true, fill: { color: K.pale } }), cell(r[1]), cell(r[2])]));
  s.addTable(rowsP, Object.assign({ x: 0.3, y: 1.33, w: 12.75, colW: [2.2, 5.3, 5.25], rowH: [0.34, 0.5, 0.5] }, tbl));
  T(s, [{ text: "→ ", options: { bold: true, color: K.navy } }, { text: "日本語の労災報告で、命に関わる型の「見逃し」に注目し、未来の年のデータで確かめた例は見当たらない。", options: { bold: true, color: K.navy } }],
    { x: 0.3, y: 2.75, w: 12.75, h: 0.4, fontSize: 13 });
  band(s, 0.3, 3.3, 12.75, "■ 目的");
  bullets(s, 0.4, 3.75, 12.55, 2.15, [
    [N("何を：日本語の災害状況の文章から"), B("事故の型（19種類）を分類するAI（BERT）を自分で学習させる"), N("。")],
    [N("どこまで：今回は、"), B("重大型の見逃し率・マクロF1で、比較対象（ルール・TF-IDF等）より良いか"), N("を、学習に使っていない未来の年（2016〜2017年）と実際の死亡事故（2018〜2024年）で確かめるところまで。")],
    [N("意義（社会的有効性）：重大な事故の見落としを減らし、分類の手間を減らすことで、"), B("命に関わる事故への対策を優先して打てる"), N("ようにする。")],
  ], 13);
  notes(s, ["（文献）Song, J.-H., Shin, S.-H., Kang, S.-Y., Won, J.-H., Yoo, K.-H. (2024). Occurrence Type Classification for Establishing Prevention Plans Based on Industrial Accident Cases Using the KoBERT Model. Applied Sciences, 14(20), 9450. https://www.mdpi.com/2076-3417/14/20/9450 （参照日：2026年12月4日）",
    "　　　　Zhang, F., Fleyeh, H., Wang, X., Lu, M. (2019). Construction site accident analysis using text mining and natural language processing techniques. Automation in Construction, 99, 238–248. https://doi.org/10.1016/j.autcon.2018.12.016 （参照日：2026年12月4日）"], 6.25);
  s.addNotes(NOTES.purpose);

  // ---------- 方法 ----------
  s = p.addSlide({ masterName: "DOC" });
  title(s, "方法　AIの手法・使用データ・評価方法");
  const rows3 = [[hcell("項目"), hcell("内容")]];
  [["AIの手法", [B("BERT（Transformer）"), N("：日本語の事前学習済みモデル ModernBERT-ja-130m（MITライセンス）を、労災の報告文で"), B("自分でファインチューニング"), N("する（外部の生成AIのAPIは使わない）")]],
    ["選んだ理由", [N("事故の型は単語ではなく「何が・どこから・どう動いたか」という意味で決まる（例：「転倒」と書いてあっても高所から落ちれば墜落・転落）。キーワードのルールではマクロF1 0.39 にとどまるため、文脈を読めるBERTを使う")]],
    ["入力 → 出力", [N("災害状況の文章（平均 約80文字）→ 事故の型 19種類（「その他」「分類不能」を除く）。正解はデータベースの公式コード")]],
    ["学習データ", [B("労働安全衛生総合研究所「労働災害データベースCSV」2006〜2014年 279,347件"), N("（全体 376,397件・約173MB）")]],
    ["評価データ", [N("検証 2015年 29,503件／主テスト 2016〜2017年 61,044件／"), B("重大災害テスト：死亡災害DB 2018〜2024年 5,263件"), N("。"), B("年で分ける"), N("（過去で学習し未来でテスト）。同じ文章は1件にまとめた")]],
    ["評価指標", [N("① "), B("マクロF1"), N("（19種類を平等に扱う）② "), B("重大型の再現率"), N("（重大型12種類をどれだけ拾えたか）③ "), B("見逃し率"), N("（死亡事故で重大型を重大型以外と誤った割合）＋95%信頼区間・マクネマー検定")]],
    ["比較対象", [N("キーワードルール、文字TF-IDF＋ロジスティック回帰（クラス重みなし／あり）・線形SVM、表データ（業種・年齢など）のみのLightGBM")]],
  ].forEach((r) => rows3.push([cell(r[0], { bold: true, fill: { color: K.pale }, align: "center", fontSize: 13 }), cell(r[1], { fontSize: 13 })]));
  s.addTable(rows3, Object.assign({ x: 0.3, y: 0.98, w: 12.75, colW: [1.9, 10.85], rowH: [0.38, 0.75, 0.75, 0.5, 0.5, 0.75, 0.75, 0.5] }, tbl));
  notes(s, ["（備考）学習は Google Colab（T4 GPU）で2エポック。不均衡対策としてクラス重み付き損失・Focal Loss を比べる。比較用に東北大BERT v3（Apache 2.0）も使う予定。", SRC_DB], 6.55);
  s.addNotes(NOTES.method);

  // ---------- 結果（進捗報告） ----------
  s = p.addSlide({ masterName: "DOC" });
  title(s, "結果（進捗報告）　BERTが比較対象を上回った");
  frame(s, 0.3, 0.95, 12.75, 1.25, [
    [B("本命のBERTは比較対象の最高値を上回った"), N("：マクロF1 0.640 → 0.673、正解率 0.802 → 0.839、"), B("死亡事故の見逃し率 4.7% → 2.9%"), N("。ただし件数の少ない重大型（爆発・感電など）は比較対象より低く、重大型の再現率は横ばい（0.572）。")],
    [N("そこでBERTに"), B("クラス重み"), N("を入れると、"), R("重大型の再現率 0.572 → 0.655"), N("（爆発 0.41→0.63、火災 0.21→0.50）、マクロF1 "), R("0.687"), N("。マクロF1の95%信頼区間は比較対象と"), B("重ならなくなった"), N("。正解率（0.834）と死亡事故の見逃し率（3.2%）はわずかに悪化。")],
  ], 12);
  const rows4 = [[hcell("モデル"), hcell("正解率"), hcell("マクロF1（95%信頼区間）"), hcell("重大型の再現率"), hcell("死亡事故 正解率"), hcell("見逃し率")]];
  MODELS.forEach((m) => rows4.push([cell(m[0], { fill: { color: K.pale } }), cell(f3(m[1]), { align: "right" }), cell(`${f3(m[2])}（${f3(m[3])}–${f3(m[4])}）`, { align: "right" }), cell(f3(m[5]), { align: "right" }), cell(f3(m[6]), { align: "right" }), cell(pct(m[7]), { align: "right" })]));
  const hb = { bold: true, fill: { color: K.hi }, align: "right" };
  rows4.push([cell("BERT：" + BERT[0], { bold: true, fill: { color: K.hi } }), cell(f3(BERT[1]), hb), cell(`${f3(BERT[2])}（${f3(BERT[3])}–${f3(BERT[4])}）`, hb), cell(f3(BERT[5]), hb), cell(f3(BERT[6]), hb), cell(pct(BERT[7]), Object.assign({}, hb, { color: K.red }))]);
  rows4.push([cell("BERT：" + BERT_W[0], { bold: true, fill: { color: K.hi } }), cell(f3(BERT_W[1]), hb), cell(`${f3(BERT_W[2])}（${f3(BERT_W[3])}–${f3(BERT_W[4])}）`, Object.assign({}, hb, { color: K.red })), cell(f3(BERT_W[5]), Object.assign({}, hb, { color: K.red })), cell(f3(BERT_W[6]), hb), cell(pct(BERT_W[7]), hb)]);
  s.addTable(rows4, Object.assign({ x: 0.3, y: 2.35, w: 8.75, colW: [3.25, 0.8, 1.95, 0.95, 1.0, 0.8], rowH: 0.4 }, tbl));
  band(s, 9.25, 2.35, 3.8, "■ 進捗（計画比：予定通り）");
  bullets(s, 9.3, 2.75, 3.7, 3.4, [
    [B("完了"), N("：データ取得・前処理、比較対象5種、BERT（交差エントロピー・クラス重み）")],
    [B("未着手"), N("：Focal Loss、東北大BERT、マクネマー検定、BERTの誤り分析")],
    [B("出たエラーと対応"), N("：①学習ライブラリの版の違いで設定が使えない → 設定を変えて解決 ②Colabの接続切れ → 途中から再開できるようにした（--resume）")],
  ], 11);
  notes(s, ["（備考）主テスト＝死傷CSV 2016〜2017年 61,044件、死亡事故＝死亡災害DB 2018〜2024年 5,263件。BERTは乱数シード1回、各約57分（T4 GPU）。マクロF1の信頼区間は比較対象と一部重なるため、差はマクネマー検定で確かめる。クラス重み版の信頼区間（0.667–0.704）は比較対象の最高（0.617–0.656）と重ならない。", SRC_DB], 6.45);
  s.addNotes(NOTES.result);

  // ---------- まとめ・考察（実験結果の予想） ----------
  s = p.addSlide({ masterName: "DOC" });
  title(s, "まとめ・考察　できたこと・できていないこと・実験結果の予想");
  const cols = [
    ["■ できたこと", [[B("BERTで全体の精度が向上"), N("（マクロF1 0.673、死亡事故の見逃し率 2.9%）")], [B("クラス重みで重大型の再現率 0.572→0.655"), N("（予想どおり）")], [N("「墜落・転落」と「転倒」の区別が改善（墜落・転落の再現率 0.82→0.88）")]]],
    ["■ できていないこと・なぜ", [[B("重大型の再現率は0.655で、目標0.8に届かない"), N("。特に交通事故（その他）は 0.05、おぼれは 0.44（テストに各18〜40件）")], [N("なぜ："), B("学習例が少なく、重みだけでは足りない"), N("。重みを付けると正解率と死亡事故の見逃し率がやや悪化（トレードオフ）")]]],
    ["■ 今後どうするか", [[B("Focal Loss"), N("で、間違えやすい例を重く学習させる")], [N("重大型の確率に「しきい値」を設け、少しでも疑わしければ人が確認する使い方を検討")], [N("マクネマー検定で差を確かめる")]]],
  ];
  cols.forEach((c, i) => {
    const x = 0.3 + i * 4.3;
    band(s, x, 0.95, 4.15, c[0]);
    bullets(s, x + 0.05, 1.37, 4.05, 2.15, c[1], 12);
  });
  band(s, 0.3, 3.2, 12.75, "■ 実験結果の予想");
  const rowsE = [[hcell("実験"), hcell("予想"), hcell("根拠"), hcell("結果")]];
  [["クラス重み付きBERT", "重大型の再現率は上がり（0.57→0.6台）、正解率は少し下がる", "TF-IDFで重みを付けると重大型の再現率 0.435→0.576、正解率 0.808→0.802 だった", "予想どおり（0.572→0.655、正解率 0.839→0.834）。爆発 0.41→0.63、火災 0.21→0.50"],
    ["Focal Loss", "クラス重みと同程度に重大型の再現率が上がり、正解率の低下は小さい", "間違えやすい例を重く学習する損失で、件数の偏りに強いとされる", "未実施（12/18まで）"],
    ["東北大BERT v3", "ModernBERT-ja と同程度（マクロF1 ±0.02）", "どちらも日本語で事前学習された同じ規模のモデル", "未実施（1/15まで）"],
    ["目標：重大型の再現率 0.8", "損失の工夫だけでは届かない", "件数が数十件の型がある → しきい値の調整と組み合わせる", "現在 0.655"]]
    .forEach((r, i) => rowsE.push([cell(r[0], { bold: true, fill: { color: K.pale } }), cell(r[1]), cell(r[2]), cell(r[3], i === 0 ? { bold: true, color: K.red } : {})]));
  s.addTable(rowsE, Object.assign({ x: 0.3, y: 3.6, w: 12.75, colW: [2.2, 3.7, 4.2, 2.65], rowH: 0.52 }, tbl));
  s.addNotes(NOTES.summary);

  // ---------- 計画 ----------
  s = p.addSlide({ masterName: "DOC" });
  title(s, "計画　1/15（プレ発表）・2/2（最終発表）までにやること");
  band(s, 0.3, 0.95, 7.6, "■ 計画");
  const rows6 = [[hcell("時期"), hcell("作業"), hcell("成果物・判断の基準")]];
  [["〜12/18", "Focal Loss、マクネマー検定、BERTの誤り分析（重大型の取りこぼし）", "重大型の再現率がさらに上がるか"],
    ["〜1/15", "東北大BERT v3との比較、乱数シード3回の平均、重大型の確率のしきい値と確認負担の検討", "プレ発表（本番さながら）"],
    ["1/22", "結果の整理、考察、デモの仕上げ", "最終発表の土台"],
    ["〜2/2", "似た事故の事例検索（ruri-v3）、デモ画面（Streamlit）、論文形式の最終報告書", "最終発表・成果物"]]
    .forEach((r) => rows6.push([cell(r[0], { bold: true, align: "center", fill: { color: K.pale } }), cell(r[1]), cell(r[2])]));
  s.addTable(rows6, Object.assign({ x: 0.3, y: 1.35, w: 7.6, colW: [1.0, 4.3, 2.3], rowH: [0.38, 0.75, 1.0, 0.55, 0.85] }, tbl));
  band(s, 8.1, 0.95, 4.95, "■ 成功の基準");
  bullets(s, 8.15, 1.35, 4.85, 1.85, [
    [N("① マクロF1で比較対象（0.640）を有意に上回る → 現在 0.687。信頼区間は重ならない（検定で最終確認）")],
    [N("② "), B("重大型の再現率 0.8以上"), N(" → 現在 0.655（クラス重み・最重要課題）")],
    [N("③ 死亡事故の見逃し率が比較対象（4.7%）より低い → 現在 2.9%")],
  ], 12);
  band(s, 8.1, 3.35, 4.95, "■ 課題・リスクと対応");
  bullets(s, 8.15, 3.75, 4.85, 2.8, [
    [B("データの利用"), N("：授業内での利用は可（教員に確認済み）。外部に転載しないため、元データ・事例の文章は公開しない")],
    [B("事故の型の定義"), N("：激突され・飛来、落下の正式な定義を原典で確認する")],
    [B("計算資源"), N("：Colab の切断に備え、途中から再開できるようにした")],
  ], 12);
  s.addNotes(NOTES.plan);

  // ---------- 【補足】 ----------
  s = p.addSlide({ masterName: "DOC" });
  title(s, "【補足】取り違えの多い組み合わせ・データの出典とライセンス");
  band(s, 0.3, 0.95, 5.2, "■ 取り違えの多い組み合わせ（比較対象）");
  const rows5 = [[hcell("正解"), hcell("予測"), hcell("件数")]];
  [["墜落、転落", "転倒", "807"], ["転倒", "墜落、転落", "603"], ["転倒", "動作の反動、無理な動作", "571"], ["はさまれ、巻き込まれ", "激突され", "497"], ["墜落、転落", "激突", "453"]]
    .forEach((r, i) => rows5.push([cell(r[0], { color: i === 0 || i === 4 ? K.red : K.ink, bold: i === 0 || i === 4 }), cell(r[1]), cell(r[2], { align: "right" })]));
  s.addTable(rows5, Object.assign({ x: 0.3, y: 1.35, w: 5.2, colW: [2.0, 2.4, 0.8], rowH: 0.36 }, tbl));
  T(s, "※TF-IDF＋ロジスティック回帰（クラス重み）の主テスト。赤字は重大型の見逃しにあたる。", { x: 0.3, y: 3.6, w: 5.2, h: 0.5, fontSize: 9, color: K.sub, valign: "top" });
  band(s, 5.7, 0.95, 7.35, "■ データの出典・使用モデルのライセンス");
  const rows7 = [[hcell("名称"), hcell("期間・件数／ライセンス")]];
  [["厚生労働省「職場のあんぜんサイト」死亡災害データベース", "1991〜2024年 49,326件"], ["労働安全衛生総合研究所「労働災害データベースCSV」", "2006〜2017年 376,397件（各年約1/4抽出）"],
    ["sbintuitions/modernbert-ja-130m", "MIT"], ["tohoku-nlp/bert-base-japanese-v3", "Apache 2.0"], ["cl-nagoya/ruri-v3（予定）", "Apache 2.0"],
    ["PyTorch・Transformers・scikit-learn・LightGBM", "BSD／Apache 2.0／MIT"]]
    .forEach((r) => rows7.push([cell(r[0], { fontSize: 10 }), cell(r[1], { fontSize: 10 })]));
  s.addTable(rows7, Object.assign({ x: 5.7, y: 1.35, w: 7.35, colW: [4.35, 3.0], rowH: 0.36 }, tbl));
  frame(s, 0.3, 4.3, 12.75, 1.1, [
    [N("データの利用は教員に確認し、"), B("無断で改変・外部に転載しなければ授業内での利用は問題ない"), N("との回答を得た（11/28）。元データと事例の文章は公開せず、図表は集計値のみから作成した。")],
  ], 12);
  notes(s, [SRC_DB], 6.6);

  await p.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
})();
