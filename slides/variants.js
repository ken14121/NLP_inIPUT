// 中間発表の下書き：デザイン3種類（ダーク／ミニマル／公的資料風）
// 使い方: npm install pptxgenjs の後、NODE_PATH=./node_modules node variants.js（その後 python fix_jpfont.py で日本語フォントを設定）
// 出力の .pptx は氏名を入れるのでコミットしない（.gitignore で除外）
const pptxgen = require("pptxgenjs");
const { applyTheme } = require("/root/.claude/skills/synced/c1745fc8-ed8e-46d1-b33f-644c0b51d037_4b499a9b-7363-47da-aeae-7a4f386d1307/pptx/scripts/apply_theme.js");

const FIG = "/home/user/NLP_inIPUT/results/figures/";
const SOURCE = "出典：厚生労働省「職場のあんぜんサイト」死亡災害データベース、労働安全衛生総合研究所「労働災害データベースCSV」をもとに作成";
const IMG2 = { path: FIG + "fig2_type_share.png", ratio: 876 / 1069 };
const IMG3 = { path: FIG + "fig3_death_rate.png", ratio: 876 / 1087 };

// ---------- データ（results/ の集計値） ----------
const RISK = [ // 型, 推計死亡率%, 重大型
  ["おぼれ", 85.644, 1], ["感電", 12.119, 1], ["火災", 11.142, 1], ["爆発", 8.643, 1], ["交通事故（その他）", 8.278, 1],
  ["破裂", 4.63, 1], ["有害物等との接触", 3.496, 1], ["交通事故（道路）", 2.968, 1], ["崩壊、倒壊", 2.712, 1], ["激突され", 1.523, 1],
  ["墜落、転落", 1.337, 1], ["はさまれ、巻き込まれ", 0.942, 1], ["高温・低温の物との接触", 0.879, 0], ["飛来、落下", 0.748, 0],
  ["踏み抜き", 0.367, 0], ["転倒", 0.108, 0], ["激突", 0.106, 0], ["切れ、こすれ", 0.045, 0], ["動作の反動、無理な動作", 0.001, 0],
];
const SHARE = [ // 型, 死傷%, 死亡%（2006〜2017年、19種類）
  ["転倒", 21.41, 2.71], ["墜落、転落", 17.34, 26.94], ["はさまれ、巻き込まれ", 13.45, 14.72], ["動作の反動、無理な動作", 12.09, 0.02],
  ["切れ、こすれ", 7.86, 0.41], ["交通事故（道路）", 7.0, 24.16], ["飛来、落下", 6.12, 5.32], ["激突され", 4.41, 7.8],
];
SHARE[0][2] = 2.7; // eda_summary の表記に合わせる
const MODELS = [ // 名前, 正解率, マクロF1, CI下, CI上, 重大型再現率, 重大災害正解率, 見逃し率, 確認負担
  ["キーワードルール", 0.528, 0.394, 0.373, 0.411, 0.343, 0.543, 0.282, null],
  ["表データのみ（LightGBM）", 0.347, 0.119, 0.117, 0.121, 0.115, 0.286, 0.264, 0.794],
  ["TF-IDF＋線形SVM", 0.810, 0.581, 0.564, 0.595, 0.457, 0.772, 0.053, null],
  ["TF-IDF＋ロジスティック回帰", 0.808, 0.568, 0.552, 0.583, 0.435, 0.765, 0.052, 0.456],
  ["TF-IDF＋ロジスティック回帰（クラス重み）", 0.802, 0.640, 0.617, 0.656, 0.576, 0.748, 0.047, 0.459],
];
const NOTES = {
  cover: "（5秒）タイトルを読む。\n労働災害の報告書の文章から、事故の型を自動で分類するAIを作っています。",
  bg: "（20秒）休業を含む死傷では転倒が21.4%で最も多いのですが、死亡事故では2.7%しかありません。死亡事故では墜落・転落と交通事故で約半分を占めます。よく起きる事故と、命に関わる事故は違います。",
  severe: "（20秒）そこで、事故の型ごとに死亡率を推計し、全体平均以上の12種類を「重大型」としました。墜落・転落の死亡率は転倒の約12倍です。この研究では、重大型を見逃さないことを重視して評価します。",
  method: "（25秒）手法は、日本語のBERTを約28万件の報告文で自分でファインチューニングします。過去の年で学習し、新しい年でテストして、実際の死亡事故の文章でも見逃し率を確認します。指標は、19種類を平等に扱うマクロF1、重大型の再現率、見逃し率の3つです。",
  result_bert: "（35秒）本命のBERTを、約28万件で1時間ほど学習させました。比較対象の最も良いモデルと比べて、マクロF1は0.64から0.67に、正解率は80%から84%に上がり、実際の死亡事故での見逃し率も4.7%から2.9%に下がりました。型別に見ると、墜落・転落のような件数の多い型は良くなりましたが、爆発や感電のような件数の少ない重大型は、クラス重みを付けたTF-IDFより下がりました。BERTには件数の偏りへの対策をまだ入れていないためと考えられ、これが次の課題です。",
  result: "（35秒）ここまでに比較対象を作りました。キーワードのルールはマクロF1が0.39、文章の文字の並びを使う機械学習は0.64です。死亡事故での見逃し率も28%から4.7%に下がりました。業種や年齢だけでは0.12しか出ず、文章を読むことが必要だと分かりました。一番多い誤りは、墜落・転落を転倒と予測するもので、単語ではなく意味で決まる区別が課題です。\n\n【BERTの結果が出たら】結果のスライドに1行（1項目）追加する。",
  prior: "（20秒）似た研究として、韓国の労災事例をBERTで分類した研究があり、正解率は93%です。ただ、言語が違い、評価も正解率が中心です。本研究は日本語の報告文で、過去で学習して未来でテストし、命に関わる型の見逃しに注目する点が違います。",
  next: "（20秒）今後は、件数の少ない重大型を取りこぼさないように、クラス重みやFocal Lossといった不均衡対策を試し、別の日本語BERTとも比較します。目標は重大型の再現率0.8以上、マクロF1で比較対象を有意に上回ることです。以上です。",
};
const f2 = (v) => v.toFixed(3);
const pct = (v) => (v * 100).toFixed(1) + "%";

function newPres(theme) {
  const p = new pptxgen();
  p.layout = "LAYOUT_WIDE"; // 13.333 x 7.5
  p.title = "労働災害報告文の事故の型分類 中間発表";
  p.theme = { headFontFace: theme.headFontFace, bodyFontFace: theme.bodyFontFace };
  return p;
}
async function save(p, file, theme) {
  await p.writeFile({ fileName: file });
  await applyTheme(file, theme);
  console.log("wrote", file);
}
const T = (s, text, o) => s.addText(text, Object.assign({ margin: 0, isTextBox: true }, o));

// =====================================================================
// A. ダーク（開発ツール風）：深い黒、1pxの線、強調色は藍色1つだけ、密度高め
// =====================================================================
async function buildDark(file) {
  const K = { bg: "08090A", panel: "0F1011", raise: "191A1B", line: "23252A", text: "F7F8F8", sub: "8A8F98", dim: "62666D", acc: "5E6AD2" };
  const THEME = { name: "Dark Indigo", headFontFace: "Meiryo UI", bodyFontFace: "Meiryo UI",
    colors: { dk1: "08090A", lt1: "F7F8F8", dk2: "0F1011", lt2: "8A8F98", accent1: "5E6AD2", accent2: "8A8F98", accent3: "23252A", accent4: "4CB782", accent5: "F2C94C", accent6: "EB5757", hlink: "828FFF", folHlink: "5E6AD2" } };
  const p = newPres(THEME);
  const TOTAL = 6;
  p.defineSlideMaster({ title: "DARK", background: { color: K.bg }, objects: [] });

  const panel = (s, x, y, w, h, name, fill = K.panel) =>
    s.addShape(p.shapes.ROUNDED_RECTANGLE, { x, y, w, h, fill: { color: fill }, line: { color: K.line, width: 0.75 }, rectRadius: 0.08, objectName: name });
  const pill = (s, x, y, w, text, kind) => {
    const c = kind === "acc" ? { f: K.acc, l: K.acc, t: "FFFFFF" } : kind === "prog" ? { f: "1C1E3A", l: K.acc, t: "B4BCF5" } : { f: K.raise, l: K.line, t: K.sub };
    s.addShape(p.shapes.ROUNDED_RECTANGLE, { x, y, w, h: 0.28, fill: { color: c.f }, line: { color: c.l, width: 0.75 }, rectRadius: 0.14, objectName: "pill " + text });
    T(s, text, { x, y, w, h: 0.28, fontSize: 10, color: c.t, align: "center", valign: "middle" });
  };
  const header = (s, n, title, sub) => {
    T(s, String(n).padStart(2, "0") + " / " + String(TOTAL).padStart(2, "0"), { x: 0.6, y: 0.35, w: 2, h: 0.3, fontSize: 11, color: K.dim, fontFace: "Consolas" });
    pill(s, 10.9, 0.34, 1.85, "中間発表 · 12/11");
    T(s, title, { x: 0.6, y: 0.75, w: 12.1, h: 0.7, fontSize: 28, bold: true, color: K.text, valign: "middle" });
    if (sub) T(s, sub, { x: 0.6, y: 1.42, w: 12.1, h: 0.4, fontSize: 14, color: K.sub });
  };
  const label = (s, x, y, w, text) => T(s, text, { x, y, w, h: 0.28, fontSize: 10, color: K.dim, fontFace: "Consolas", charSpacing: 1 });
  const foot = (s, text) => T(s, text, { x: 0.6, y: 7.05, w: 12.1, h: 0.25, fontSize: 9, color: K.dim });

  // 1. 表紙
  let s = p.addSlide({ masterName: "DARK" });
  s.addShape(p.shapes.ROUNDED_RECTANGLE, { x: 4.9, y: 0.55, w: 3.55, h: 0.36, fill: { color: K.panel }, line: { color: K.line, width: 0.75 }, rectRadius: 0.18, objectName: "status chip" });
  s.addShape(p.shapes.OVAL, { x: 5.08, y: 0.67, w: 0.12, h: 0.12, fill: { color: K.acc }, line: { color: K.acc }, objectName: "status dot" });
  T(s, "人工知能応用 · 中間発表 · ACTIVE", { x: 5.28, y: 0.55, w: 3.1, h: 0.36, fontSize: 11, color: K.sub, valign: "middle", fontFace: "Consolas" });
  T(s, [{ text: "BERTを用いた労働災害報告文の", options: { breakLine: true } }, { text: "事故の型分類と重大災害の見逃し低減" }],
    { x: 1.0, y: 1.3, w: 11.33, h: 1.75, fontSize: 38, bold: true, color: K.text, align: "center", valign: "middle" });
  T(s, "報告文から事故の型（19種類）を分類し、命に関わる型を見逃さないAIを自分で学習させる", { x: 1.0, y: 3.1, w: 11.33, h: 0.45, fontSize: 15, color: K.sub, align: "center" });
  panel(s, 2.9, 3.95, 7.53, 2.75, "issue panel");
  const rows = [["RQ-1", "文章から事故の型（19種類）を分類する", "In Progress", "prog"], ["RQ-2", "重大型の見逃しを減らす", "Todo", ""], ["DATA", "死傷 37.6万件・死亡 4.9万件を整理", "Done", ""]];
  rows.forEach((r, i) => {
    const y = 4.15 + i * 0.5;
    s.addShape(p.shapes.OVAL, { x: 3.15, y: y + 0.09, w: 0.14, h: 0.14, fill: { color: r[2] === "Done" ? K.acc : K.panel }, line: { color: r[2] === "Done" ? K.acc : K.sub, width: 1 }, objectName: "row dot " + r[0] });
    T(s, r[0], { x: 3.45, y, w: 0.8, h: 0.32, fontSize: 11, color: K.dim, fontFace: "Consolas", valign: "middle" });
    T(s, r[1], { x: 4.25, y, w: 4.4, h: 0.32, fontSize: 13, color: K.text, valign: "middle" });
    pill(s, 8.85, y + 0.02, 1.3, r[2], r[3]);
  });
  s.addShape(p.shapes.LINE, { x: 2.9, y: 5.75, w: 7.53, h: 0, line: { color: K.line, width: 0.75 }, objectName: "divider" });
  T(s, "氏名", { x: 3.15, y: 5.95, w: 4, h: 0.5, fontSize: 13, color: K.sub, valign: "middle" });
  s.addShape(p.shapes.ROUNDED_RECTANGLE, { x: 8.2, y: 5.98, w: 1.95, h: 0.45, fill: { color: K.acc }, line: { color: K.acc }, rectRadius: 0.08, objectName: "button" });
  T(s, "2026.12.11", { x: 8.2, y: 5.98, w: 1.95, h: 0.45, fontSize: 13, bold: true, color: "FFFFFF", align: "center", valign: "middle" });
  s.addNotes(NOTES.cover);

  // 2. 背景
  s = p.addSlide({ masterName: "DARK" });
  header(s, 2, "よく起きる事故と、命に関わる事故は違う", "2006〜2017年の事故の型の割合。死傷（休業4日以上）と死亡を比べる");
  const stat = (y, lab, num, name, desc, numColor) => {
    panel(s, 0.6, y, 4.3, 2.05, "stat " + name);
    label(s, 0.85, y + 0.2, 3.8, lab);
    T(s, num, { x: 0.85, y: y + 0.5, w: 3.8, h: 0.8, fontSize: 40, bold: true, color: numColor, valign: "middle" });
    T(s, [{ text: name, options: { bold: true, color: K.text, breakLine: true } }, { text: desc, options: { color: K.sub } }], { x: 0.85, y: y + 1.3, w: 3.8, h: 0.65, fontSize: 12 });
  };
  stat(2.05, "INJURY · 死傷で最多", "21.4%", "転倒", "死亡では 2.7% だけ", K.text);
  stat(4.3, "FATAL · 死亡で最多", "26.9%", "墜落・転落", "交通事故（道路）24.2% と合わせて約半分", K.acc);
  panel(s, 5.2, 2.05, 7.53, 4.3, "chart panel");
  label(s, 5.45, 2.2, 7, "SHARE BY TYPE · 上位8種類（%）");
  const cats = SHARE.map((r) => r[0]).reverse();
  s.addChart(p.charts.BAR, [
    { name: "死傷", labels: cats, values: SHARE.map((r) => r[1]).reverse() },
    { name: "死亡", labels: cats, values: SHARE.map((r) => r[2]).reverse() },
  ], {
    x: 5.35, y: 2.45, w: 7.25, h: 3.85, barDir: "bar", barGapWidthPct: 50, chartColors: [K.dim, K.acc],
    showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.0", dataLabelFontSize: 9, dataLabelColor: K.sub, dataLabelFontFace: "+mn-lt",
    showLegend: true, legendPos: "t", legendFontSize: 10, legendColor: K.sub, legendFontFace: "+mn-lt",
    catAxisLabelFontSize: 10, catAxisLabelColor: K.sub, catAxisLabelFontFace: "+mn-lt", catAxisLineShow: false,
    valAxisHidden: true, valAxisMinVal: 0, valAxisMaxVal: 32, valGridLine: { style: "none" }, catGridLine: { style: "none" },
    objectName: "share chart",
  });
  T(s, [{ text: "目的  ", options: { bold: true, color: K.acc } }, { text: "報告文から事故の型を自動で分類し、命に関わる型を見逃さないAIを作る", options: { color: K.text } }],
    { x: 0.6, y: 6.55, w: 12.1, h: 0.35, fontSize: 13 });
  foot(s, SOURCE);
  s.addNotes(NOTES.bg);

  // 3. 重大型
  s = p.addSlide({ masterName: "DARK" });
  header(s, 3, "見逃してはいけない「重大型」を決める", "推計死亡率 ＝ 死亡件数 ÷（死傷件数×4）。2006〜2017年");
  panel(s, 0.6, 2.05, 4.3, 2.2, "ratio panel");
  label(s, 0.85, 2.25, 3.8, "FALL vs SLIP · 推計死亡率");
  T(s, "×12", { x: 0.85, y: 2.55, w: 3.8, h: 0.95, fontSize: 48, bold: true, color: K.acc, valign: "middle" });
  T(s, "墜落・転落 1.34% は、転倒 0.11% の約12倍", { x: 0.85, y: 3.5, w: 3.8, h: 0.6, fontSize: 12, color: K.text });
  panel(s, 0.6, 4.45, 4.3, 2.2, "definition panel");
  label(s, 0.85, 4.65, 3.8, "DEFINITION · 重大型");
  T(s, [{ text: "全体平均 0.89% 以上の12種類", options: { bold: true, color: K.text, breakLine: true } },
    { text: "評価では、重大型の見逃しの少なさを重視する。境界付近（はさまれ 0.94%、高温・低温 0.88%）は閾値を変えて確認する", options: { color: K.sub, fontSize: 11 } }],
  { x: 0.85, y: 4.95, w: 3.8, h: 1.6, fontSize: 14, valign: "top", paraSpaceAfter: 4 });
  panel(s, 5.2, 2.05, 7.53, 4.85, "risk list");
  label(s, 5.45, 2.15, 4, "TYPE");
  label(s, 8.25, 2.15, 1.2, "RATE %");
  const lx = 9.35, lw = 2.3, rh = 0.235;
  const lg = (v) => Math.max(0.03, ((Math.log10(Math.max(v, 0.001)) + 3) / 5) * lw);
  RISK.forEach((r, i) => {
    const y = 2.42 + i * rh;
    T(s, r[0], { x: 5.45, y, w: 2.8, h: rh, fontSize: 10, color: r[2] ? K.text : K.sub, valign: "middle" });
    T(s, r[1] >= 1 ? r[1].toFixed(2) : r[1].toFixed(3), { x: 8.25, y, w: 0.95, h: rh, fontSize: 10, color: r[2] ? K.text : K.sub, valign: "middle", align: "right", fontFace: "Consolas" });
    s.addShape(p.shapes.RECTANGLE, { x: lx, y: y + 0.07, w: lg(r[1]), h: rh - 0.12, fill: { color: r[2] ? K.acc : K.dim }, line: { color: r[2] ? K.acc : K.dim, width: 0 }, objectName: "bar " + r[0] });
    if (r[2]) T(s, "重大", { x: 11.85, y: y + 0.02, w: 0.6, h: rh - 0.04, fontSize: 8, color: "B4BCF5", align: "center", valign: "middle" });
  });
  const thx = lx + lg(0.893);
  s.addShape(p.shapes.LINE, { x: thx, y: 2.4, w: 0, h: rh * 19 + 0.05, line: { color: K.sub, width: 0.75, dashType: "dash" }, objectName: "average line" });
  T(s, "平均 0.89%（対数目盛）", { x: thx - 0.9, y: 6.92 - 0.3, w: 1.8, h: 0.25, fontSize: 8, color: K.sub, align: "center" });
  foot(s, SOURCE);
  s.addNotes(NOTES.severe);

  // 4. 手法
  s = p.addSlide({ masterName: "DARK" });
  header(s, 4, "手法：自分で学習させたBERTで19種類に分類する", "過去の年で学習し、未来の年でテストする（ランダムに分けない）");
  panel(s, 0.6, 2.05, 6.0, 4.85, "pipeline");
  label(s, 0.85, 2.2, 5, "PIPELINE");
  const pipe = [["01", "入力", "災害状況の文章（平均 約80文字）"], ["02", "モデル", "ModernBERT-ja-130m（MIT）を約28万件でファインチューニング"], ["03", "出力", "事故の型 19種類のどれか（墜落・転落、転倒、はさまれ…）"], ["04", "評価", "重大型を重大型以外と誤っていないかを確かめる"]];
  pipe.forEach((r, i) => {
    const y = 2.6 + i * 1.05;
    s.addShape(p.shapes.ROUNDED_RECTANGLE, { x: 0.85, y, w: 5.5, h: 0.88, fill: { color: i === 1 ? "16182B" : K.raise }, line: { color: i === 1 ? K.acc : K.line, width: 0.75 }, rectRadius: 0.06, objectName: "step " + r[0] });
    T(s, r[0], { x: 1.05, y, w: 0.5, h: 0.88, fontSize: 12, color: i === 1 ? K.acc : K.dim, valign: "middle", fontFace: "Consolas" });
    T(s, [{ text: r[1], options: { bold: true, color: K.text, breakLine: true } }, { text: r[2], options: { color: K.sub, fontSize: 11 } }], { x: 1.6, y: y + 0.08, w: 4.6, h: 0.75, fontSize: 14, valign: "middle" });
  });
  panel(s, 6.9, 2.05, 5.83, 2.45, "split");
  label(s, 7.15, 2.2, 5, "SPLIT · 年で分ける");
  const sp = [["学習", "2006–2014", 279347], ["検証", "2015", 29503], ["主テスト", "2016–2017", 61044], ["重大災害テスト", "死亡DB 2018–2024", 5263]];
  sp.forEach((r, i) => {
    const y = 2.55 + i * 0.45;
    T(s, r[0], { x: 7.15, y, w: 1.7, h: 0.35, fontSize: 12, color: K.text, valign: "middle" });
    T(s, r[1], { x: 8.85, y, w: 1.75, h: 0.35, fontSize: 10, color: K.sub, valign: "middle", fontFace: "Consolas" });
    s.addShape(p.shapes.RECTANGLE, { x: 10.6, y: y + 0.12, w: Math.max(0.04, (r[2] / 279347) * 1.0), h: 0.12, fill: { color: i >= 2 ? K.acc : K.dim }, line: { color: i >= 2 ? K.acc : K.dim, width: 0 }, objectName: "split bar " + r[0] });
    T(s, r[2].toLocaleString("en-US"), { x: 11.65, y, w: 0.9, h: 0.35, fontSize: 10, color: K.sub, valign: "middle", align: "right", fontFace: "Consolas" });
  });
  panel(s, 6.9, 4.7, 5.83, 2.2, "metrics");
  label(s, 7.15, 4.85, 5, "METRICS");
  const mt = [["マクロF1", "19種類を平等に扱う"], ["重大型の再現率", "重大型12種類をどれだけ拾えたか"], ["見逃し率", "死亡事故で重大型を重大型以外と誤った割合"]];
  mt.forEach((r, i) => {
    const y = 5.2 + i * 0.52;
    T(s, r[0], { x: 7.15, y, w: 1.9, h: 0.4, fontSize: 13, bold: true, color: K.text, valign: "middle" });
    T(s, r[1], { x: 9.05, y, w: 3.5, h: 0.4, fontSize: 11, color: K.sub, valign: "middle" });
  });
  foot(s, "比較：東北大BERT v3（Apache 2.0）、不均衡対策としてクラス重み付き・Focal Loss を比べる");
  s.addNotes(NOTES.method);

  // 5. 結果
  s = p.addSlide({ masterName: "DARK" });
  header(s, 5, "比較対象：文章を使う機械学習はルールより大きく良い", "主テスト 2016〜2017年 61,044件／重大災害テスト 死亡DB 2018〜2024年 5,263件");
  panel(s, 0.6, 2.05, 8.1, 4.85, "result table");
  label(s, 0.85, 2.2, 3.5, "MODEL");
  label(s, 4.75, 2.2, 1.3, "マクロF1");
  label(s, 6.45, 2.2, 1.1, "重大型再現");
  label(s, 7.6, 2.2, 1.0, "見逃し");
  const ordered = [MODELS[4], MODELS[2], MODELS[3], MODELS[0], MODELS[1]];
  ordered.forEach((m, i) => {
    const y = 2.6 + i * 0.68, best = i === 0;
    if (best) s.addShape(p.shapes.ROUNDED_RECTANGLE, { x: 0.75, y: y - 0.06, w: 7.8, h: 0.6, fill: { color: "16182B" }, line: { color: K.acc, width: 0.75 }, rectRadius: 0.06, objectName: "best row" });
    T(s, m[0], { x: 0.85, y, w: 3.8, h: 0.48, fontSize: 12, color: best ? K.text : K.sub, bold: best, valign: "middle" });
    s.addShape(p.shapes.RECTANGLE, { x: 4.75, y: y + 0.18, w: m[2] * 1.15, h: 0.12, fill: { color: best ? K.acc : K.dim }, line: { color: best ? K.acc : K.dim, width: 0 }, objectName: "f1 bar " + i });
    T(s, f2(m[2]), { x: 5.55, y, w: 0.8, h: 0.48, fontSize: 12, color: best ? K.text : K.sub, valign: "middle", align: "right", fontFace: "Consolas" });
    T(s, f2(m[5]), { x: 6.45, y, w: 0.9, h: 0.48, fontSize: 12, color: best ? K.text : K.sub, valign: "middle", align: "right", fontFace: "Consolas" });
    T(s, pct(m[7]), { x: 7.5, y, w: 0.95, h: 0.48, fontSize: 12, color: best ? K.text : K.sub, valign: "middle", align: "right", fontFace: "Consolas" });
  });
  s.addShape(p.shapes.LINE, { x: 0.85, y: 6.0, w: 7.6, h: 0, line: { color: K.line, width: 0.75 }, objectName: "divider" });
  T(s, "ModernBERT-ja-130m（本命）", { x: 0.85, y: 6.15, w: 3.8, h: 0.48, fontSize: 12, color: K.text, valign: "middle" });
  pill(s, 4.75, 6.25, 1.3, "In Progress", "prog");
  T(s, "Colab で学習中。結果が出たらこの行を埋める", { x: 6.2, y: 6.15, w: 2.4, h: 0.48, fontSize: 10, color: K.dim, valign: "middle" });
  const calls = [["0.39 → 0.64", "マクロF1：ルール → TF-IDF（重み付き）"], ["28% → 4.7%", "死亡事故の見逃し率"], ["0.12", "表データだけ → 文章を読むことが必要"], ["807件", "最多の誤り：墜落・転落 →「転倒」"]];
  calls.forEach((c, i) => {
    const y = 2.05 + i * 1.23;
    panel(s, 9.0, y, 3.73, 1.08, "callout " + i);
    T(s, c[0], { x: 9.2, y: y + 0.1, w: 3.4, h: 0.5, fontSize: 20, bold: true, color: i === 0 ? K.acc : K.text, valign: "middle" });
    T(s, c[1], { x: 9.2, y: y + 0.6, w: 3.4, h: 0.4, fontSize: 11, color: K.sub, valign: "top" });
  });
  foot(s, SOURCE);
  s.addNotes(NOTES.result);

  // 6. 今後
  s = p.addSlide({ masterName: "DARK" });
  header(s, 6, "今後：BERTで「意味で決まる区別」を改善する", "マイルストーンと目標");
  panel(s, 0.6, 2.05, 7.6, 4.85, "roadmap");
  label(s, 0.85, 2.2, 5, "ROADMAP");
  const ms = [["M-1", "BERTの初期結果（ModernBERT-ja-130m）", "〜12/11", "In Progress", "prog"], ["M-2", "不均衡対策：クラス重み・Focal Loss", "〜1/15", "Todo", ""], ["M-3", "東北大BERT v3 との比較", "〜1/15", "Todo", ""], ["M-4", "乱数シード3回の平均・検定", "〜1/15", "Todo", ""], ["M-5", "似た事故の事例検索・デモ画面", "〜2/2", "Todo", ""], ["M-6", "最終報告書（論文形式）", "〜2/2", "Todo", ""]];
  ms.forEach((r, i) => {
    const y = 2.6 + i * 0.68;
    s.addShape(p.shapes.OVAL, { x: 0.9, y: y + 0.15, w: 0.16, h: 0.16, fill: { color: r[3] === "Todo" ? K.panel : K.acc }, line: { color: r[3] === "Todo" ? K.sub : K.acc, width: 1 }, objectName: "status " + r[0] });
    T(s, r[0], { x: 1.2, y, w: 0.6, h: 0.46, fontSize: 11, color: K.dim, valign: "middle", fontFace: "Consolas" });
    T(s, r[1], { x: 1.85, y, w: 3.9, h: 0.46, fontSize: 13, color: K.text, valign: "middle" });
    T(s, r[2], { x: 5.75, y, w: 0.85, h: 0.46, fontSize: 11, color: K.sub, valign: "middle", fontFace: "Consolas" });
    pill(s, 6.65, y + 0.09, 1.3, r[3], r[4]);
  });
  const goal = (y, lab, num, desc) => {
    panel(s, 8.5, y, 4.23, 2.3, "goal " + lab);
    label(s, 8.75, y + 0.2, 3.8, lab);
    T(s, num, { x: 8.75, y: y + 0.5, w: 3.8, h: 0.9, fontSize: 40, bold: true, color: K.acc, valign: "middle" });
    T(s, desc, { x: 8.75, y: y + 1.45, w: 3.8, h: 0.7, fontSize: 12, color: K.sub, valign: "top" });
  };
  goal(2.05, "TARGET · 重大型の再現率", "≥ 0.80", "今は 0.58（TF-IDF・重み付き）");
  goal(4.6, "TARGET · マクロF1", "> 0.640", "比較対象の最高値を上回る（検定 p<0.05）");
  s.addNotes(NOTES.next);

  await save(p, file, THEME);
}

// =====================================================================
// B. ミニマル（製品紹介ページ風）：明るい灰色の地に白いタイル、大きな見出し、青は1か所だけ
// =====================================================================
async function buildMinimal(file) {
  const K = { bg: "F5F5F7", card: "FFFFFF", text: "1D1D1F", sub: "6E6E73", faint: "D2D2D7", ring: "E8E8ED", blue: "0066CC", nav: "1D1D1F" };
  const THEME = { name: "Minimal Aluminum", headFontFace: "Yu Gothic UI", bodyFontFace: "Yu Gothic UI",
    colors: { dk1: "1D1D1F", lt1: "FFFFFF", dk2: "6E6E73", lt2: "F5F5F7", accent1: "0066CC", accent2: "1D1D1F", accent3: "86868B", accent4: "D2D2D7", accent5: "34C759", accent6: "FF9500", hlink: "0066CC", folHlink: "6E6E73" } };
  const p = newPres(THEME);
  p.defineSlideMaster({ title: "MINIMAL", background: { color: K.bg }, objects: [] });
  const SECTIONS = ["背景", "重大型", "手法", "結果", "今後"];
  const nav = (s, active) => {
    s.addShape(p.shapes.RECTANGLE, { x: 0, y: 0, w: 13.333, h: 0.42, fill: { color: K.nav }, line: { color: K.nav, width: 0 }, objectName: "navigation" });
    T(s, "労働災害 × BERT", { x: 0.6, y: 0, w: 2.5, h: 0.42, fontSize: 11, bold: true, color: "F5F5F7", valign: "middle" });
    SECTIONS.forEach((t, i) => T(s, t, { x: 4.3 + i * 1.0, y: 0, w: 0.95, h: 0.42, fontSize: 11, color: t === active ? "FFFFFF" : "86868B", bold: t === active, align: "center", valign: "middle" }));
    T(s, "中間発表 12/11", { x: 10.6, y: 0, w: 2.15, h: 0.42, fontSize: 11, color: "86868B", align: "right", valign: "middle" });
  };
  const tile = (s, x, y, w, h, name) => s.addShape(p.shapes.ROUNDED_RECTANGLE, { x, y, w, h, fill: { color: K.card }, line: { color: K.card, width: 0 }, rectRadius: 0.22, objectName: name });
  const hero = (s, eyebrow, head, sub, y = 0.85, size = 40) => {
    T(s, eyebrow, { x: 1, y, w: 11.33, h: 0.3, fontSize: 12, color: K.sub, align: "center", charSpacing: 2 });
    T(s, head, { x: 0.8, y: y + 0.3, w: 11.73, h: size / 50 + 0.35, fontSize: size, bold: true, color: K.text, align: "center", valign: "middle", charSpacing: -1 });
    if (sub) T(s, sub, { x: 1.2, y: y + 0.3 + size / 50 + 0.4, w: 10.93, h: 0.45, fontSize: 17, color: K.sub, align: "center" });
  };
  const pillBtn = (s, x, y, w, text, filled) => {
    s.addShape(p.shapes.ROUNDED_RECTANGLE, { x, y, w, h: 0.52, fill: { color: filled ? K.blue : K.bg }, line: { color: K.blue, width: 1 }, rectRadius: 0.26, objectName: "pill " + text });
    T(s, text, { x, y, w, h: 0.52, fontSize: 14, color: filled ? "FFFFFF" : K.blue, align: "center", valign: "middle" });
  };
  const foot = (s, text) => T(s, text, { x: 0.6, y: 7.08, w: 12.1, h: 0.25, fontSize: 9, color: "86868B", align: "center" });

  // 1. 表紙
  let s = p.addSlide({ masterName: "MINIMAL" });
  [3.35, 2.75, 2.15].forEach((d, i) => s.addShape(p.shapes.OVAL, { x: 6.667 - d, y: 3.95 - d, w: d * 2, h: d * 2, fill: { color: K.bg, transparency: 100 }, line: { color: K.ring, width: 1 }, objectName: "ring " + i }));
  nav(s, "");
  T(s, "人工知能応用 · 中間発表", { x: 1, y: 1.15, w: 11.33, h: 0.35, fontSize: 13, color: K.sub, align: "center", charSpacing: 2 });
  T(s, "重大災害を、見逃さない。", { x: 0.8, y: 1.6, w: 11.73, h: 1.4, fontSize: 60, bold: true, color: K.text, align: "center", valign: "middle", charSpacing: -2 });
  T(s, [{ text: "BERTを用いた労働災害報告文の事故の型分類と", options: { breakLine: true } }, { text: "重大災害の見逃し低減" }], { x: 1.5, y: 3.15, w: 10.33, h: 0.9, fontSize: 20, color: K.sub, align: "center" });
  pillBtn(s, 4.75, 4.55, 1.9, "2026.12.11", true);
  pillBtn(s, 6.85, 4.55, 1.75, "氏名", false);
  tile(s, 3.67, 5.8, 6.0, 0.75, "spec tile");
  T(s, [{ text: "データ  ", options: { color: K.sub } }, { text: "死傷 37.6万件・死亡 4.9万件  ", options: { color: K.text } }, { text: "モデル  ", options: { color: K.sub } }, { text: "ModernBERT-ja", options: { color: K.text } }],
    { x: 3.9, y: 5.8, w: 5.6, h: 0.75, fontSize: 13, align: "center", valign: "middle" });
  s.addNotes(NOTES.cover);

  // 2. 背景
  s = p.addSlide({ masterName: "MINIMAL" });
  nav(s, "背景");
  hero(s, "背景", "よく起きる事故と、命を奪う事故は違う。", "2006〜2017年の労働災害。事故の型の割合を、死傷と死亡で比べました。");
  const big = (x, lab, num, desc) => {
    tile(s, x, 3.1, 5.7, 3.55, "tile " + lab);
    T(s, lab, { x: x + 0.4, y: 3.4, w: 4.9, h: 0.4, fontSize: 16, color: K.sub, align: "center" });
    T(s, num, { x: x + 0.4, y: 3.85, w: 4.9, h: 1.5, fontSize: 80, bold: true, color: K.text, align: "center", valign: "middle", charSpacing: -2 });
    T(s, desc, { x: x + 0.4, y: 5.45, w: 4.9, h: 0.9, fontSize: 16, color: K.text, align: "center", valign: "top" });
  };
  big(0.8, "死傷で最も多い：転倒", "21.4%", "でも、死亡では 2.7%。");
  big(6.83, "死亡で最も多い：墜落・転落", "26.9%", "交通事故（道路）24.2% と合わせて約半分。");
  foot(s, "死傷＝死亡・休業4日以上。" + SOURCE);
  s.addNotes(NOTES.bg);

  // 3. 重大型
  s = p.addSlide({ masterName: "MINIMAL" });
  nav(s, "重大型");
  hero(s, "重大型", "約12倍。", "墜落・転落の推計死亡率（1.34%）は、転倒（0.11%）の約12倍。", 0.75, 60);
  tile(s, 0.8, 3.15, 11.73, 3.75, "figure tile");
  s.addImage({ path: IMG3.path, x: 1.1, y: 3.25, h: 3.55, w: 3.55 / IMG3.ratio, altText: "事故の型ごとの推計死亡率の横棒グラフ", objectName: "fig3" });
  T(s, "重大型", { x: 6.0, y: 3.6, w: 6.2, h: 0.4, fontSize: 16, color: K.sub });
  T(s, "全体平均 0.89% 以上の12種類。", { x: 6.0, y: 4.0, w: 6.2, h: 0.6, fontSize: 26, bold: true, color: K.text, charSpacing: -0.5 });
  T(s, "おぼれ、感電、火災、爆発、交通事故、破裂、有害物、崩壊・倒壊、激突され、墜落・転落、はさまれ・巻き込まれ。", { x: 6.0, y: 4.7, w: 6.2, h: 1.0, fontSize: 15, color: K.sub, valign: "top" });
  T(s, "この12種類を見逃さないことを、評価の中心にします。", { x: 6.0, y: 5.85, w: 6.2, h: 0.5, fontSize: 16, bold: true, color: K.text });
  foot(s, "推計死亡率＝死亡件数÷（死傷件数×4）。" + SOURCE);
  s.addNotes(NOTES.severe);

  // 4. 手法
  s = p.addSlide({ masterName: "MINIMAL" });
  nav(s, "手法");
  hero(s, "手法", "文章を読んで、19種類に分ける。", "日本語のBERTを、労災の報告文で自分でファインチューニングします。");
  const three = [["28万件", "学習に使う報告文", "2006〜2014年の死傷データ"], ["19種類", "事故の型を1つ選ぶ", "ModernBERT-ja-130m（MIT）"], ["3つ", "評価の物差し", "マクロF1・再現率・見逃し率"]];
  three.forEach((t, i) => {
    const x = 0.8 + i * 3.98;
    tile(s, x, 3.05, 3.77, 2.6, "tile " + t[0]);
    T(s, t[0], { x: x + 0.2, y: 3.25, w: 3.37, h: 1.0, fontSize: 48, bold: true, color: K.text, align: "center", valign: "middle", charSpacing: -1.5 });
    T(s, t[1], { x: x + 0.2, y: 4.3, w: 3.37, h: 0.45, fontSize: 17, bold: true, color: K.text, align: "center" });
    T(s, t[2], { x: x + 0.2, y: 4.8, w: 3.37, h: 0.6, fontSize: 14, color: K.sub, align: "center" });
  });
  tile(s, 0.8, 5.9, 11.73, 0.95, "split tile");
  const steps = ["学習  2006–2014", "検証  2015", "テスト  2016–2017", "死亡事故  2018–2024"];
  steps.forEach((t, i) => {
    T(s, t, { x: 1.0 + i * 2.95, y: 5.9, w: 2.6, h: 0.95, fontSize: 14, color: i >= 2 ? K.text : K.sub, bold: i >= 2, align: "center", valign: "middle" });
    if (i < 3) T(s, "›", { x: 3.55 + i * 2.95, y: 5.9, w: 0.35, h: 0.95, fontSize: 22, color: "86868B", align: "center", valign: "middle" });
  });
  foot(s, "過去で学習し、未来の報告でテストする（ランダムに分けると性能を楽観的に見積もるため）");
  s.addNotes(NOTES.method);

  // 5. 結果
  s = p.addSlide({ masterName: "MINIMAL" });
  nav(s, "結果");
  hero(s, "ここまでの結果（比較対象）", "0.39 → 0.64", "キーワードのルールから、文章を学習する機械学習へ。マクロF1が大きく上がりました。", 0.75, 54);
  tile(s, 0.8, 3.05, 7.4, 3.85, "chart tile");
  const ord = [MODELS[1], MODELS[0], MODELS[3], MODELS[2], MODELS[4]];
  s.addChart(p.charts.BAR, [{ name: "マクロF1", labels: ord.map((m) => m[0]), values: ord.map((m) => m[2]) }], {
    x: 1.0, y: 3.2, w: 7.0, h: 3.6, barDir: "bar", barGapWidthPct: 45, chartColors: ["C7C7CC", "C7C7CC", "C7C7CC", "C7C7CC", K.text],
    showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.00", dataLabelFontSize: 12, dataLabelColor: K.text, dataLabelFontFace: "+mn-lt",
    showLegend: false, showTitle: true, title: "マクロF1（主テスト 2016〜2017年）", titleFontSize: 13, titleColor: K.sub, titleFontFace: "+mn-lt",
    catAxisLabelFontSize: 11, catAxisLabelColor: K.text, catAxisLabelFontFace: "+mn-lt", catAxisLineShow: false,
    valAxisHidden: true, valAxisMinVal: 0, valAxisMaxVal: 0.8, valGridLine: { style: "none" }, catGridLine: { style: "none" },
    objectName: "macro f1 chart",
  });
  const mini = [["28% → 4.7%", "死亡事故の見逃し率"], ["0.12", "業種・年齢だけ。文章を読むことが必要"], ["807件", "最多の誤り：墜落・転落を「転倒」と予測"]];
  mini.forEach((m, i) => {
    const y = 3.05 + i * 1.32;
    tile(s, 8.45, y, 4.08, 1.17, "stat " + i);
    T(s, m[0], { x: 8.7, y: y + 0.1, w: 3.6, h: 0.55, fontSize: 26, bold: true, color: K.text, valign: "middle", charSpacing: -1 });
    T(s, m[1], { x: 8.7, y: y + 0.65, w: 3.6, h: 0.45, fontSize: 13, color: K.sub, valign: "top" });
  });
  foot(s, "BERT（ModernBERT-ja-130m）は学習中。" + SOURCE);
  s.addNotes(NOTES.result);

  // 6. 今後
  s = p.addSlide({ masterName: "MINIMAL" });
  nav(s, "今後");
  hero(s, "今後", "次は、BERTで。", "単語ではなく意味で決まる区別（墜落か、転倒か）を改善します。", 0.75, 54);
  const plan = [["12/11まで", "BERTの初期結果", "全データで学習して比べる"], ["1/15まで", "比べて確かめる", "不均衡対策・東北大BERT・シード3回"], ["2/2まで", "使える形にする", "事例検索・デモ画面・最終報告書"]];
  plan.forEach((t, i) => {
    const x = 0.8 + i * 3.98;
    tile(s, x, 3.05, 3.77, 2.45, "plan " + i);
    T(s, t[0], { x: x + 0.3, y: 3.3, w: 3.17, h: 0.4, fontSize: 14, color: K.sub });
    T(s, t[1], { x: x + 0.3, y: 3.75, w: 3.17, h: 0.6, fontSize: 24, bold: true, color: K.text, charSpacing: -0.5 });
    T(s, t[2], { x: x + 0.3, y: 4.45, w: 3.17, h: 0.85, fontSize: 14, color: K.sub, valign: "top" });
  });
  pillBtn(s, 3.0, 5.95, 3.55, "目標：重大型の再現率 0.8以上", true);
  pillBtn(s, 6.8, 5.95, 3.55, "マクロF1で有意に改善", false);
  s.addNotes(NOTES.next);

  await save(p, file, THEME);
}

// =====================================================================
// C. 公的資料風（網羅型）：青い太字の見出し、右上の資料ラベル、枠囲みの◆箇条書き、表、備考と出典
// =====================================================================
async function buildDocument(file) {
  const K = { navy: "1F3A93", ink: "1A1A1A", sub: "444444", red: "C00000", frame: "1F2C6B", pale: "E9EDF7", head: "D5DCEF", beige: "EFECE6", line: "8C9BC7" };
  const THEME = { name: "Public Document", headFontFace: "BIZ UDPGothic", bodyFontFace: "BIZ UDPGothic",
    colors: { dk1: "1A1A1A", lt1: "FFFFFF", dk2: "1F3A93", lt2: "E9EDF7", accent1: "1F3A93", accent2: "C00000", accent3: "5B7BD5", accent4: "8C9BC7", accent5: "EFECE6", accent6: "F2B134", hlink: "1F3A93", folHlink: "6B4FA0" } };
  const p = newPres(THEME);
  let page = 0;
  p.defineSlideMaster({ title: "DOC", background: { color: "FFFFFF" }, objects: [] });
  const B = (t) => ({ text: t, options: { bold: true, underline: { style: "sng" } } });
  const N = (t) => ({ text: t });
  const pageNo = (s) => T(s, String(page), { x: 12.45, y: 7.08, w: 0.6, h: 0.3, fontSize: 14, color: K.ink, align: "right" });
  const tag = (s) => {
    s.addShape(p.shapes.RECTANGLE, { x: 10.35, y: 0.18, w: 2.7, h: 0.5, fill: { color: "FFFFFF" }, line: { color: K.red, width: 1 }, objectName: "document tag" });
    T(s, [{ text: "人工知能応用 中間発表", options: { breakLine: true } }, { text: "（2026年12月11日）資料" }], { x: 10.35, y: 0.18, w: 2.7, h: 0.5, fontSize: 9, color: K.red, align: "center", valign: "middle" });
  };
  const title = (s, text) => {
    page++;
    T(s, text, { x: 0.3, y: 0.18, w: 9.9, h: 0.55, fontSize: 22, bold: true, color: K.navy, valign: "middle" });
    s.addShape(p.shapes.LINE, { x: 0.3, y: 0.8, w: 12.75, h: 0, line: { color: K.navy, width: 1.5 }, objectName: "title rule" });
    tag(s);
    pageNo(s);
  };
  const frame = (s, x, y, w, h, paras, fs = 13) => {
    s.addShape(p.shapes.RECTANGLE, { x, y, w, h, fill: { color: "FFFFFF" }, line: { color: K.frame, width: 1.25 }, objectName: "frame" });
    const runs = [];
    paras.forEach((para, i) => {
      runs.push({ text: "◆ ", options: { bold: true, color: K.ink } });
      para.forEach((r, j) => runs.push({ text: r.text, options: Object.assign({}, r.options, j === para.length - 1 && i < paras.length - 1 ? { breakLine: true } : {}) }));
    });
    T(s, runs, { x: x + 0.15, y: y + 0.08, w: w - 0.3, h: h - 0.16, fontSize: fs, color: K.ink, valign: "middle", paraSpaceAfter: 3, lineSpacingMultiple: 1.05 });
  };
  const band = (s, x, y, w, text) => {
    s.addShape(p.shapes.RECTANGLE, { x, y, w, h: 0.34, fill: { color: K.navy }, line: { color: K.navy, width: 0 }, objectName: "band " + text });
    T(s, text, { x: x + 0.12, y, w: w - 0.24, h: 0.34, fontSize: 13, bold: true, color: "FFFFFF", valign: "middle" });
  };
  const notes = (s, lines, y = 6.55) => T(s, lines.map((l, i) => ({ text: l, options: i < lines.length - 1 ? { breakLine: true } : {} })),
    { x: 0.3, y, w: 12.0, h: 7.05 - y + 0.02, fontSize: 9, color: K.sub, valign: "top" });
  const cell = (t, o = {}) => ({ text: t, options: Object.assign({ fontSize: 11, color: K.ink, valign: "middle" }, o) });
  const hcell = (t, o = {}) => cell(t, Object.assign({ bold: true, fill: { color: K.head }, align: "center" }, o));
  const tbl = { border: { type: "solid", pt: 0.75, color: K.line }, margin: [0.03, 0.06, 0.03, 0.06], fontFace: "BIZ UDPGothic" };

  // 表紙
  let s = p.addSlide({ masterName: "DOC" });
  s.addShape(p.shapes.RECTANGLE, { x: 11.35, y: 0.35, w: 1.6, h: 0.45, fill: { color: "FFFFFF" }, line: { color: K.ink, width: 1 }, objectName: "material number" });
  T(s, "中間発表資料", { x: 11.35, y: 0.35, w: 1.6, h: 0.45, fontSize: 12, bold: true, color: K.ink, align: "center", valign: "middle" });
  T(s, [{ text: "BERTを用いた労働災害報告文の", options: { breakLine: true } }, { text: "事故の型分類と重大災害の見逃し低減" }], { x: 0.8, y: 2.2, w: 11.5, h: 1.5, fontSize: 32, bold: true, color: K.ink, valign: "bottom" });
  s.addShape(p.shapes.LINE, { x: 0.8, y: 3.85, w: 8.6, h: 0, line: { color: K.navy, width: 3 }, objectName: "cover rule" });
  T(s, "〜 研究の進捗（12月11日時点）〜", { x: 0.8, y: 3.95, w: 8.6, h: 0.45, fontSize: 16, color: K.ink });
  T(s, "2026年12月11日　人工知能応用（個人研究）　氏名", { x: 0.8, y: 4.5, w: 9, h: 0.4, fontSize: 13, color: K.sub });
  s.addNotes(NOTES.cover);

  // 1. 背景・問題意識
  s = p.addSlide({ masterName: "DOC" });
  title(s, "1. 研究の背景・問題意識");
  frame(s, 0.3, 0.95, 12.75, 1.85, [
    [N("労働災害の報告書には「災害状況」の文章があり、"), B("事故の型（墜落・転落、転倒など19種類）は人が文章を読んで分類"), N("している。件数が多く、分類の手間と判断の揺れが課題。")],
    [N("死傷（休業4日以上）で最も多い型は"), B("転倒（21.4%）"), N("だが、死亡では2.7%にとどまる。死亡は"), B("墜落・転落（26.9%）と交通事故（道路）（24.2%）で約半分"), N("を占める。"), B("よく起きる事故と、命に関わる事故は違う。")],
    [N("本研究では、"), B("報告文から事故の型を自動で分類するAIを自分で学習させ"), N("、死亡につながりやすい型（重大型）の"), B("見逃しの少なさを重視して評価"), N("する。")],
  ], 13);
  s.addImage({ path: IMG2.path, x: 0.4, y: 2.95, h: 3.55, w: 3.55 / IMG2.ratio, altText: "事故の型の割合を死傷と死亡で比べた横棒グラフ", objectName: "fig2" });
  band(s, 5.0, 2.95, 8.05, "主な数値（2006〜2017年）");
  const rows1 = [[hcell("事故の型"), hcell("死傷に占める割合"), hcell("死亡に占める割合"), hcell("推計死亡率")]];
  [["転倒", "21.4%", "2.7%", "0.11%"], ["墜落、転落", "17.3%", "26.9%", "1.34%"], ["はさまれ、巻き込まれ", "13.4%", "14.7%", "0.94%"], ["動作の反動、無理な動作", "12.1%", "0.0%", "0.001%"], ["交通事故（道路）", "7.0%", "24.2%", "2.97%"], ["全体（19種類）", "100%", "100%", "0.89%"]]
    .forEach((r, i) => rows1.push([cell(r[0], { fill: { color: K.pale } }), cell(r[1], { align: "right", bold: i === 0 }), cell(r[2], { align: "right", bold: i === 1 || i === 4, color: i === 1 || i === 4 ? K.red : K.ink }), cell(r[3], { align: "right" })]));
  s.addTable(rows1, Object.assign({ x: 5.0, y: 3.35, w: 8.05, colW: [2.8, 1.75, 1.75, 1.75], rowH: 0.36 }, tbl));
  T(s, [{ text: "→ 死傷の件数だけを見ると転倒が目立つが、命に関わるのは墜落・転落や交通事故。", options: { bold: true, color: K.navy } }], { x: 5.0, y: 5.95, w: 8.05, h: 0.45, fontSize: 12 });
  notes(s, ["（備考）死傷＝労働安全衛生総合研究所「労働災害データベースCSV」2006〜2017年（死亡・休業4日以上、各年約1/4の無作為抽出）。死亡＝厚生労働省「職場のあんぜんサイト」死亡災害データベース。",
    "　　　　割合は「その他」「分類不能」を除く19種類での値。推計死亡率＝死亡件数÷（死傷件数×4）。", SOURCE]);
  s.addNotes(NOTES.bg);

  // 2. 先行研究
  s = p.addSlide({ masterName: "DOC" });
  title(s, "2. 先行研究と本研究の位置づけ");
  frame(s, 0.3, 0.95, 12.75, 1.0, [
    [N("事故報告の文章を機械学習で分類する研究はある。ただし、"), B("日本語の労災報告"), N("で、"), B("年で分けた評価"), N("と"), B("命に関わる型の見逃し"), N("に注目した例は見当たらない。")],
  ], 13);
  const rowsP = [[hcell("文献"), hcell("対象データ"), hcell("手法・結果"), hcell("本研究との違い・参考にする点")]];
  [
    ["Song ほか（2024）Applied Sciences 14(20), 9450", "韓国の産業災害事例 約210万件（23年分）", "KoBERT で事故の発生型を分類。最良モデルの正解率 93.1%", "最も近い研究。言語が韓国語で、評価は正解率が中心。本研究は日本語で、重大型の見逃し率・マクロF1を重視"],
    ["Zhang ほか（2019）Automation in Construction 99, 238–248", "建設現場の事故報告（英語）", "テキストマイニング・自然言語処理と機械学習のアンサンブルで事故原因を分類", "従来の機械学習の比較の仕方を参考にする。本研究はBERTを使い、TF-IDF等を比較対象にする"],
    ["本研究", "日本の労災報告 死傷 37.6万件＋死亡 4.9万件", "日本語BERT（ModernBERT-ja-130m）を自分でファインチューニング", "過去で学習し未来でテスト。死亡事故でも見逃し率を確認"],
  ].forEach((r, i) => rowsP.push(r.map((t, j) => cell(t, Object.assign({ fontSize: 12 }, j === 0 ? { bold: true, fill: { color: K.pale } } : {}, i === 2 ? { fill: { color: "FFF4D6" }, bold: j === 0 } : {})))));
  s.addTable(rowsP, Object.assign({ x: 0.3, y: 2.15, w: 12.75, colW: [2.7, 2.6, 3.45, 4.0], rowH: [0.4, 1.05, 1.05, 0.85] }, tbl));
  notes(s, ["（文献）Song, J.-H., Shin, S.-H., Kang, S.-Y., Won, J.-H., Yoo, K.-H. (2024). Occurrence Type Classification for Establishing Prevention Plans Based on Industrial Accident Cases Using the KoBERT Model. Applied Sciences, 14(20), 9450. https://www.mdpi.com/2076-3417/14/20/9450",
    "　　　　Zhang, F., Fleyeh, H., Wang, X., Lu, M. (2019). Construction site accident analysis using text mining and natural language processing techniques. Automation in Construction, 99, 238–248. https://doi.org/10.1016/j.autcon.2018.12.016"], 5.9);
  s.addNotes(NOTES.prior);

  // 3. 重大型
  s = p.addSlide({ masterName: "DOC" });
  title(s, "3. 重大型の定義と根拠");
  s.addImage({ path: IMG3.path, x: 0.3, y: 0.95, h: 5.5, w: 5.5 / IMG3.ratio, altText: "事故の型ごとの推計死亡率の横棒グラフ（対数目盛）", objectName: "fig3" });
  band(s, 7.3, 0.95, 5.75, "■ 定義");
  T(s, [N("事故の型ごとに"), B("推計死亡率＝死亡件数÷（死傷件数×4）"), N("を求め、"), B("全体平均（0.893%）以上の型を「重大型」"), N("とする（12種類）。墜落・転落 1.34% は転倒 0.11% の"), { text: "約12倍", options: { bold: true, color: K.red } }, N("。")],
    { x: 7.35, y: 1.35, w: 5.65, h: 1.15, fontSize: 12, color: K.ink, valign: "top" });
  band(s, 7.3, 2.55, 5.75, "■ 分類");
  const rows2 = [[hcell("区分"), hcell("事故の型")],
    [cell("重大型（12）", { bold: true, color: K.red, fill: { color: K.pale } }), cell("おぼれ、感電、火災、爆発、交通事故（その他）、破裂、有害物等との接触、交通事故（道路）、崩壊・倒壊、激突され、墜落・転落、はさまれ・巻き込まれ")],
    [cell("それ以外（7）", { bold: true, fill: { color: K.pale } }), cell("高温・低温の物との接触、飛来・落下、踏み抜き、転倒、激突、切れ・こすれ、動作の反動・無理な動作")]];
  s.addTable(rows2, Object.assign({ x: 7.3, y: 2.95, w: 5.75, colW: [1.45, 4.3] }, tbl));
  band(s, 7.3, 4.7, 5.75, "■ 留意点");
  T(s, [{ text: "・境界付近の型（はさまれ 0.94%、高温・低温 0.88%）があるため、閾値を変えても結論が変わらないかを確認する。", options: { breakLine: true } },
    { text: "・件数の少ない型（おぼれ等）は推計がぶれやすい。死亡DBと死傷CSVが重なる2006〜2017年で算出。" }],
  { x: 7.35, y: 5.1, w: 5.65, h: 1.3, fontSize: 12, color: K.ink, valign: "top", paraSpaceAfter: 4 });
  notes(s, ["（備考）推計死亡率は、死傷データが約1/4の抽出であるため件数を4倍して全体を推計した値。死亡件数は死亡災害データベースの件数。", SOURCE]);
  s.addNotes(NOTES.severe);

  // 3. 手法と評価
  s = p.addSlide({ masterName: "DOC" });
  title(s, "4. 手法と評価方法");
  const rows3 = [[hcell("項目"), hcell("内容")]];
  [
    ["入力", [N("災害状況の文章（平均 約80文字）")]],
    ["出力（正解）", [N("事故の型 19種類（「その他」「分類不能」を除く）。正解はデータベースに記録された公式の事故の型コード")]],
    ["モデル", [B("ModernBERT-ja-130m（MITライセンス）を自分でファインチューニング"), N("。比較：東北大BERT v3（Apache 2.0）。外部の生成AIのAPIは使わない")]],
    ["学習方法", [N("交差エントロピー（基本）／クラス重み付き／Focal Loss（件数の偏りへの対策を比較）。Google Colab の GPU で学習")]],
    ["データの分け方", [B("年で分ける"), N("：学習 2006〜2014年 279,347件／検証 2015年 29,503件／主テスト 2016〜2017年 61,044件／重大災害テスト 死亡DB 2018〜2024年 5,263件。同じ文章は1件にまとめ、学習とテストの両方に入らないようにした")]],
    ["評価指標", [N("① "), B("マクロF1"), N("（19種類を平等に扱う）　② "), B("重大型のマクロ再現率"), N("　③ "), B("重大災害テストの見逃し率"), N("　＋ 確認負担（重大型の90%を拾うのに人が確認する報告の割合）、処理速度")]],
    ["結果の信頼性", [N("乱数シード3回の平均と標準偏差、ブートストラップ法の95%信頼区間、マクネマー検定でモデル間の差を確認")]],
    ["比較対象", [N("多数派クラス、キーワードルール（18本）、文字TF-IDF＋ロジスティック回帰（クラス重みなし／あり）、TF-IDF＋線形SVM、表データのみ（業種・規模・時間・月・年齢）のLightGBM")]],
  ].forEach((r) => rows3.push([cell(r[0], { bold: true, fill: { color: K.pale }, align: "center", fontSize: 13 }), cell(r[1], { fontSize: 13 })]));
  s.addTable(rows3, Object.assign({ x: 0.3, y: 0.98, w: 12.75, colW: [2.0, 10.75], rowH: [0.38, 0.48, 0.48, 0.7, 0.5, 0.75, 0.7, 0.5, 0.7] }, tbl));
  notes(s, ["（備考）年で分ける理由：転倒の割合が2006年19.4%→2017年23.1%と年々変化しており、ランダムに分けると未来の報告に対する性能を楽観的に見積もるため。",
    "　　　　成功の基準（案）：①マクロF1がTF-IDFより有意に高い（p<0.05） ②重大型のマクロ再現率0.8以上 ③重大災害テストの見逃し率がベースラインより低い"], 6.55);
  s.addNotes(NOTES.method);

  // 4. 結果
  s = p.addSlide({ masterName: "DOC" });
  title(s, "5. ここまでの結果（BERTと比較対象の評価）");
  frame(s, 0.3, 0.95, 12.75, 1.55, [
    [B("本命のBERTは比較対象の最高値を上回った"), N("：マクロF1 0.640 → "), { text: "0.673", options: { bold: true, color: K.red, underline: { style: "sng" } } }, N("、正解率 0.802 → 0.839、"), B("死亡事故の見逃し率 4.7% → 2.9%"), N("。")],
    [N("型別では、"), B("件数の多い型は上がった"), N("（墜落・転落 0.82→0.88）が、"), B("件数の少ない重大型は下がったものもある"), N("（爆発 0.51→0.41、感電 0.83→0.73）。重大型の再現率は 0.576→0.572 で横ばい → "), { text: "次はクラス重み・Focal Lossで改善を狙う", options: { bold: true, color: K.red, underline: { style: "sng" } } }, N("。")],
    [N("キーワードルールは 0.394、表データ（業種・年齢など）だけでは 0.119 で、"), B("文章を読むことが必要"), N("。")],
  ], 12);
  const rows4 = [[hcell("モデル"), hcell("正解率"), hcell("マクロF1（95%信頼区間）"), hcell("重大型の再現率"), hcell("重大災害テスト 正解率"), hcell("見逃し率"), hcell("確認負担")]];
  MODELS.forEach((m, i) => {
    const best = false, o = {};
    rows4.push([cell(m[0], Object.assign({ fill: { color: K.pale } }, o)), cell(f2(m[1]), Object.assign({ align: "right" }, o)), cell(`${f2(m[2])}（${f2(m[3])}–${f2(m[4])}）`, Object.assign({ align: "right" }, o)),
      cell(f2(m[5]), Object.assign({ align: "right" }, o)), cell(f2(m[6]), Object.assign({ align: "right" }, o)), cell(pct(m[7]), Object.assign({ align: "right" }, o)), cell(m[8] == null ? "−" : pct(m[8]), Object.assign({ align: "right" }, o))]);
  });
  const hb = { bold: true, fill: { color: "FFF4D6" }, align: "right" };
  rows4.push([cell("ModernBERT-ja-130m（本命・交差エントロピー）", { bold: true, fill: { color: "FFF4D6" } }), cell("0.839", hb), cell("0.673（0.649–0.691）", hb), cell("0.572", hb), cell("0.837", hb), cell("2.9%", Object.assign({}, hb, { color: K.red })), cell("43.6%", hb)]);
  s.addTable(rows4, Object.assign({ x: 0.3, y: 2.65, w: 8.9, colW: [2.55, 0.75, 2.15, 0.95, 1.0, 0.7, 0.8], rowH: 0.42 }, tbl));
  band(s, 9.4, 2.65, 3.65, "取り違えの多い組み合わせ");
  const rows5 = [[hcell("正解"), hcell("予測"), hcell("件数")]];
  [["墜落、転落", "転倒", "807"], ["転倒", "墜落、転落", "603"], ["転倒", "動作の反動", "571"], ["はさまれ", "激突され", "497"]].forEach((r, i) =>
    rows5.push([cell(r[0], { fontSize: 10, color: i === 0 ? K.red : K.ink, bold: i === 0 }), cell(r[1], { fontSize: 10 }), cell(r[2], { fontSize: 10, align: "right" })]));
  s.addTable(rows5, Object.assign({ x: 9.4, y: 3.05, w: 3.65, colW: [1.35, 1.6, 0.7], rowH: 0.34 }, tbl));
  T(s, "※TF-IDF＋ロジスティック回帰（クラス重み）の主テストでの件数。1行目は重大型の見逃しにあたる。BERTの誤り分析は次回。", { x: 9.4, y: 4.85, w: 3.65, h: 0.7, fontSize: 9, color: K.sub, valign: "top" });
  notes(s, ["（備考）BERT は Google Colab（T4 GPU）で2エポック・約57分学習。乱数シード1回の結果。クラス重み付きBERTは学習中で、結果が出しだい追記する。マクロF1の95%信頼区間は比較対象と一部重なるため、差の検定（マクネマー検定）を次回行う。型別の比較はクラス重み付きTF-IDFとの再現率。",
    "　　　　主テスト＝死傷CSV 2016〜2017年 61,044件。重大災害テスト＝死亡DB 2018〜2024年 5,263件。見逃し率＝正解が重大型の事例を重大型以外の型と予測した割合。",
    "　　　　確認負担＝重大型の確率の合計が高い順に人が確認するとき、重大型の90%を拾うのに必要な確認の割合（確率を出せるモデルのみ。理論上の下限は約39%）。", SOURCE], 6.0);
  s.addNotes(NOTES.result_bert);

  // 5. 今後
  s = p.addSlide({ masterName: "DOC" });
  title(s, "6. 今後の予定と課題");
  band(s, 0.3, 0.95, 7.6, "■ 予定");
  const rows6 = [[hcell("時期"), hcell("作業"), hcell("成果物・判断の基準")]];
  [["〜12/11", "ModernBERT-ja-130m（交差エントロピー）を全データで学習 → 完了（12/4）。クラス重み付きBERTを学習中（12/4開始）。マクネマー検定と誤り分析", "比較表・図に追加"],
    ["12/18", "中間発表を受けた方針の確認", "教員によるテーマ継続の判定"],
    ["〜1/15", "不均衡対策（クラス重み・Focal Loss）、東北大BERT v3との比較、乱数シード3回、重大災害テストの見逃し率・確認負担", "プレ発表（3分）"],
    ["1/22", "結果の整理、誤り分析、デモの仕上げ", "最終発表の土台"],
    ["〜2/2", "似た事故の事例検索（ruri-v3）、デモ画面（Streamlit）、論文形式の最終報告書", "最終発表（4分）・成果物"]]
    .forEach((r) => rows6.push([cell(r[0], { bold: true, align: "center", fill: { color: K.pale } }), cell(r[1]), cell(r[2])]));
  s.addTable(rows6, Object.assign({ x: 0.3, y: 1.35, w: 7.6, colW: [1.0, 4.3, 2.3], rowH: [0.4, 0.85, 0.6, 1.15, 0.6, 1.0] }, tbl));
  band(s, 8.1, 0.95, 4.95, "■ 課題・リスクと対応");
  T(s, [
    { text: "・データの利用条件：", options: { bold: true } }, { text: "授業内での利用は可（教員に確認済み）。外部への転載はしないため、元データ・事例の文章は公開せず、リポジトリには集計値のみを置く。", options: { breakLine: true } },
    { text: "・事故の型の定義：", options: { bold: true } }, { text: "激突され・飛来、落下の正式な定義を原典で確認する。", options: { breakLine: true } },
    { text: "・計算資源：", options: { bold: true } }, { text: "Colab の切断に備え、途中から再開できるようにした（--resume）。", options: { breakLine: true } },
    { text: "・件数の少ない型：", options: { bold: true } }, { text: "おぼれ（テスト18件）などは評価がぶれやすい。信頼区間を付けて示す。" },
  ], { x: 8.15, y: 1.35, w: 4.85, h: 3.2, fontSize: 12, color: K.ink, valign: "top", paraSpaceAfter: 4 });
  band(s, 8.1, 4.05, 4.95, "■ 成功の基準（案）");
  T(s, [
    { text: "① マクロF1でTF-IDF（0.640）を有意に上回る（p<0.05）→ BERT 0.673（信頼区間が一部重なるため検定で確認）", options: { breakLine: true } },
    { text: "② 重大型のマクロ再現率 0.8以上 → 現在 0.572（未達・最重要課題）", options: { breakLine: true } },
    { text: "③ 重大災害テストの見逃し率が比較対象（4.7%）より低い → BERT 2.9%" },
  ], { x: 8.15, y: 4.45, w: 4.85, h: 1.3, fontSize: 12, color: K.ink, valign: "top", paraSpaceAfter: 4 });
  s.addNotes(NOTES.next);

  // 参考
  s = p.addSlide({ masterName: "DOC" });
  title(s, "【参考】データの出典・利用条件・使用モデルのライセンス");
  const rows7 = [[hcell("区分"), hcell("名称"), hcell("期間・件数／ライセンス"), hcell("用途・扱い")]];
  [["データ", "厚生労働省「職場のあんぜんサイト」死亡災害データベース", "1991〜2024年 49,326件", "重大災害テスト、推計死亡率"],
    ["データ", "労働安全衛生総合研究所「労働災害データベースCSV」", "2006〜2017年 376,397件（各年約1/4抽出）", "学習・検証・主テスト、推計死亡率"],
    ["モデル", "sbintuitions/modernbert-ja-130m", "MIT", "本命のモデル"],
    ["モデル", "tohoku-nlp/bert-base-japanese-v3", "Apache 2.0", "比較用"],
    ["モデル", "cl-nagoya/ruri-v3（予定）", "Apache 2.0", "似た事故の事例検索"],
    ["ソフトウェア", "PyTorch、Transformers、scikit-learn、LightGBM、pandas、matplotlib", "BSD／Apache 2.0／MIT 等", "学習・評価・図の作成"]]
    .forEach((r) => rows7.push([cell(r[0], { bold: true, align: "center", fill: { color: K.pale } }), cell(r[1]), cell(r[2]), cell(r[3])]));
  s.addTable(rows7, Object.assign({ x: 0.3, y: 0.98, w: 12.75, colW: [1.4, 5.0, 3.4, 2.95], rowH: 0.45 }, tbl));
  frame(s, 0.3, 4.45, 12.75, 1.2, [
    [N("両サイトとも二次利用の規定を明記したページが見当たらなかったため教員に確認し、"), B("無断で改変・外部に転載しなければ授業内での利用は問題ない"), N("との回答を得た（11/28）。")],
    [N("そのため、"), B("元データ・加工データ・事例の文章は公開しない"), N("。本資料の図表は集計値のみから作成し、例文は自作の作成例を使っている。")],
  ], 12);
  notes(s, ["（備考）モデルは版によってライセンスが異なる場合があるため、追加するときは毎回モデルカードを確認する。継承条件付き（CC BY-SA など）のモデルは使わない。"], 6.3);

  await save(p, file, THEME);
}

(async () => {
  await buildDark("midterm_dark.pptx");
  await buildMinimal("midterm_minimal.pptx");
  await buildDocument("midterm_document.pptx");
})();
