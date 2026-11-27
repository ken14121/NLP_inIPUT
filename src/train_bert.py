"""BERT系モデルのファインチューニング（事故の型の19クラス分類）。Google Colab の GPU での実行を想定。

例）
  # 動作確認（学習データの5%、1エポック）
  python src/train_bert.py --model sbintuitions/modernbert-ja-130m --sample_frac 0.05 --epochs 1 --run_name smoke
  # 本番（交差エントロピー）
  python src/train_bert.py --model sbintuitions/modernbert-ja-130m --epochs 2 --run_name mbert130m_ce
  # 不均衡対策（クラス重み付き / Focal Loss）
  python src/train_bert.py --model sbintuitions/modernbert-ja-130m --loss weighted_ce --run_name mbert130m_wce
  python src/train_bert.py --model sbintuitions/modernbert-ja-130m --loss focal --gamma 2 --run_name mbert130m_focal
  # 比較：東北大BERT v3（pip install fugashi unidic-lite が必要）
  python src/train_bert.py --model tohoku-nlp/bert-base-japanese-v3 --run_name tohoku_v3_ce
  # Colab が途中で切れたとき：同じコマンドに --resume を付けて実行し直すと、最後のチェックポイントから続ける

出力
  results/bert_<run_name>.json   評価指標（集計値のみ、公開可）
  outputs/<run_name>/            モデルと予測（文章を含むため公開しない）
"""
import argparse
import json
import shutil
import time

import numpy as np
import pandas as pd
import torch
import torch.nn.functional as F
from transformers import (AutoConfig, AutoModelForSequenceClassification, AutoTokenizer,
                          DataCollatorWithPadding, Trainer, TrainingArguments, set_seed)

from config import LABEL_NAMES, OUTPUTS, PROCESSED, RESULTS
from metrics import bootstrap_ci, evaluate, load_severe

LABEL2ID = {l: i for i, l in enumerate(LABEL_NAMES)}


def parse():
    p = argparse.ArgumentParser()
    p.add_argument("--model", default="sbintuitions/modernbert-ja-130m")
    p.add_argument("--run_name", required=True)
    p.add_argument("--max_len", type=int, default=192)
    p.add_argument("--epochs", type=float, default=2)
    p.add_argument("--lr", type=float, default=3e-5)
    p.add_argument("--batch", type=int, default=32)
    p.add_argument("--grad_accum", type=int, default=1)
    p.add_argument("--warmup_ratio", type=float, default=0.06)
    p.add_argument("--weight_decay", type=float, default=0.01)
    p.add_argument("--loss", choices=["ce", "weighted_ce", "focal"], default="ce")
    p.add_argument("--weight_power", type=float, default=0.5,
                   help="クラス重み = (N / (K * n_k)) ** power。1.0でsklearnのbalancedと同じ、0.5で平方根")
    p.add_argument("--gamma", type=float, default=2.0, help="Focal Loss の γ")
    p.add_argument("--sample_frac", type=float, default=1.0, help="学習データを型ごとに同じ割合で間引く（試行用）")
    p.add_argument("--eval_limit", type=int, default=0, help="評価データの上限件数（0=全件、試行用）")
    p.add_argument("--seed", type=int, default=42)
    p.add_argument("--no_fp16", action="store_true")
    p.add_argument("--resume", action="store_true",
                   help="outputs/<run_name>/ckpt に途中のチェックポイントがあれば、そこから学習を再開する（Colab の切断対策）")
    p.add_argument("--keep_ckpt", action="store_true",
                   help="学習後も途中のチェックポイント（数GB）を残す。既定では評価と保存が済んだら消す")
    return p.parse_args()


class TextDataset(torch.utils.data.Dataset):
    def __init__(self, enc, labels):
        self.enc, self.labels = enc, labels

    def __len__(self):
        return len(self.labels)

    def __getitem__(self, i):
        item = {k: v[i] for k, v in self.enc.items()}
        item["labels"] = int(self.labels[i])
        return item


class WeightedTrainer(Trainer):
    def __init__(self, *a, loss_type="ce", class_weights=None, gamma=2.0, **kw):
        super().__init__(*a, **kw)
        self.loss_type, self.class_weights, self.gamma = loss_type, class_weights, gamma

    def compute_loss(self, model, inputs, return_outputs=False, **kwargs):
        labels = inputs.pop("labels")
        outputs = model(**inputs)
        logits = outputs.logits
        w = self.class_weights.to(logits.device) if self.class_weights is not None else None
        if self.loss_type == "focal":
            logp = F.log_softmax(logits.float(), dim=-1)
            logp_t = logp.gather(1, labels[:, None]).squeeze(1)
            loss = -((1 - logp_t.exp()) ** self.gamma) * logp_t
            if w is not None:
                loss = loss * w[labels]
            loss = loss.mean()
        else:
            loss = F.cross_entropy(logits.float(), labels, weight=w if self.loss_type == "weighted_ce" else None)
        return (loss, outputs) if return_outputs else loss


def load_split(name, limit=0, seed=42):
    d = pd.read_csv(PROCESSED / f"{name}.csv.gz", usecols=["year", "text", "type"])
    d = d[d["type"].isin(LABEL2ID)]
    if limit and len(d) > limit:
        d = d.sample(limit, random_state=seed)
    return d.reset_index(drop=True)


def main():
    a = parse()
    set_seed(a.seed)
    out_dir = OUTPUTS / a.run_name
    out_dir.mkdir(parents=True, exist_ok=True)

    train = load_split("train")
    if a.sample_frac < 1:
        parts = [g.sample(max(1, int(len(g) * a.sample_frac)), random_state=a.seed)
                 for _, g in train.groupby("type")]
        train = pd.concat(parts).sample(frac=1, random_state=a.seed).reset_index(drop=True)
    evals = {s: load_split(s, a.eval_limit, a.seed) for s in ["valid", "test", "fatal_test"]}

    tok = AutoTokenizer.from_pretrained(a.model)
    config = AutoConfig.from_pretrained(a.model, num_labels=len(LABEL_NAMES),
                                        id2label=dict(enumerate(LABEL_NAMES)), label2id=LABEL2ID)
    if getattr(config, "model_type", "") == "modernbert":
        config.reference_compile = False  # Colab での torch.compile 由来のエラーを避ける
    # 分類層は19クラス用に新しく作る（読み込むモデルにクラス数の違う分類層があっても置き換える）
    model = AutoModelForSequenceClassification.from_pretrained(a.model, config=config,
                                                               ignore_mismatched_sizes=True)

    def encode(df):
        enc = tok(df["text"].tolist(), truncation=True, max_length=a.max_len)
        return TextDataset(dict(enc), df["type"].map(LABEL2ID).values)

    ds_train = encode(train)
    ds_eval = {s: encode(d) for s, d in evals.items()}

    counts = np.bincount(train["type"].map(LABEL2ID), minlength=len(LABEL_NAMES)).astype(float)
    counts[counts == 0] = 1
    weights = torch.tensor((counts.sum() / (len(counts) * counts)) ** a.weight_power, dtype=torch.float)
    weights = weights / weights.mean()

    def compute_metrics(p):
        pred = p.predictions.argmax(-1)
        y = p.label_ids
        r = evaluate([LABEL_NAMES[i] for i in y], [LABEL_NAMES[i] for i in pred])
        return {"macro_f1": r["macro_f1"], "accuracy": r["accuracy"], "severe_macro_recall": r["severe_macro_recall"]}

    fp16 = torch.cuda.is_available() and not a.no_fp16
    # warmup_ratio は transformers のバージョンによって使えないため、ステップ数に直して渡す
    steps_per_epoch = -(-len(ds_train) // (a.batch * a.grad_accum))
    warmup_steps = int(steps_per_epoch * a.epochs * a.warmup_ratio)
    args = TrainingArguments(
        output_dir=str(out_dir / "ckpt"), run_name=a.run_name, seed=a.seed,
        num_train_epochs=a.epochs, learning_rate=a.lr, warmup_steps=warmup_steps,
        weight_decay=a.weight_decay, per_device_train_batch_size=a.batch,
        per_device_eval_batch_size=a.batch * 2, gradient_accumulation_steps=a.grad_accum,
        eval_strategy="epoch", save_strategy="epoch", save_total_limit=1,
        load_best_model_at_end=True, metric_for_best_model="macro_f1", greater_is_better=True,
        logging_steps=100, fp16=fp16, report_to=[], dataloader_num_workers=2,
    )
    trainer = WeightedTrainer(
        model=model, args=args, train_dataset=ds_train, eval_dataset=ds_eval["valid"],
        data_collator=DataCollatorWithPadding(tok), compute_metrics=compute_metrics,
        loss_type=a.loss, class_weights=weights if a.loss != "ce" else None, gamma=a.gamma,
    )
    ckpt_dir = out_dir / "ckpt"
    resume = a.resume and ckpt_dir.exists() and any(ckpt_dir.glob("checkpoint-*"))
    if resume:
        print("resume from", sorted(ckpt_dir.glob("checkpoint-*"))[-1].name)
    t0 = time.time()
    trainer.train(resume_from_checkpoint=True if resume else None)
    train_sec = time.time() - t0

    severe = load_severe()
    result = {"run_name": a.run_name, "args": vars(a), "train_size": len(ds_train),
              "train_time_sec": round(train_sec, 1), "gpu": torch.cuda.get_device_name(0) if torch.cuda.is_available() else "cpu"}
    for s, ds in ds_eval.items():
        t0 = time.time()
        out = trainer.predict(ds)
        sec = time.time() - t0
        proba = torch.softmax(torch.tensor(out.predictions, dtype=torch.float), -1).numpy()
        pred = [LABEL_NAMES[i] for i in proba.argmax(-1)]
        y = evals[s]["type"].tolist()
        r = evaluate(y, pred, severe, proba=proba, classes=LABEL_NAMES)
        r["sec_per_1000_reports"] = round(sec / len(y) * 1000, 3)
        if s == "test":
            r["macro_f1_ci95"] = bootstrap_ci(y, pred, "macro_f1", n_boot=300)
        result[s] = r
        o = evals[s].copy()
        o["pred"] = pred
        o["p_max"] = proba.max(-1)
        o.to_csv(out_dir / f"preds_{s}.csv.gz", index=False)
        print(s, {k: r[k] for k in ["accuracy", "macro_f1", "severe_macro_recall", "severe_miss_rate"]})
    RESULTS.mkdir(exist_ok=True)
    (RESULTS / f"bert_{a.run_name}.json").write_text(json.dumps(result, ensure_ascii=False, indent=2))
    trainer.save_model(str(out_dir / "best"))
    tok.save_pretrained(str(out_dir / "best"))
    if not a.keep_ckpt:
        shutil.rmtree(ckpt_dir, ignore_errors=True)  # 最良モデルは best/ に保存済み。Google ドライブの容量を空ける


if __name__ == "__main__":
    main()
