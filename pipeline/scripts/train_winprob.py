"""Train the Kya Hua? win-probability model and export it for the app.

Usage: python -I train_winprob.py <balls_csv_gz> <out_dir> <demo_match_id> [<demo_match_id> ...]

Two logistic models (first innings, chase) on polynomial terms of a few
cricket features. Conditions enter through a "par" score: the expected
first-innings total for that match, estimated only from matches played
BEFORE it (venue -> competition -> dataset, with shrinkage), so nothing
leaks from the future. The export is plain JSON so the same model runs in
the browser and in Node.

Writes:
  winprob_model.json   model + metrics, consumed by the app
  winprob_vectors.json sample inputs/outputs for the TypeScript parity test
  demo_pars.json       par for each demo match
  winprob_report.md    evaluation report
  winprob_eval.json    the same evaluation, for the app's "How it works" page
"""
import json
import sys
from itertools import combinations_with_replacement
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, log_loss, roc_auc_score

SPLIT_DATE = "2023-07-01"  # train before, test on or after
GLOBAL_PAR = 160.0
K_COMP = 5.0  # shrinkage strength (in matches) for competition mean
K_VENUE = 4.0  # shrinkage strength for venue mean


# ---------------------------------------------------------------- par score
def compute_pars(matches: pd.DataFrame) -> pd.Series:
    """Par first-innings total per match, using only earlier matches (365 days)."""
    m = matches.sort_values("date").reset_index(drop=True)
    dates = pd.to_datetime(m["date"]).to_numpy()
    totals = m["first_total"].to_numpy(dtype=float)
    pars = np.empty(len(m))
    year = np.timedelta64(365, "D")
    for i in range(len(m)):
        window = (dates < dates[i]) & (dates >= dates[i] - year)
        same_src = window & (m["source"].to_numpy() == m.at[i, "source"])
        base = totals[same_src].mean() if same_src.sum() >= 10 else GLOBAL_PAR
        comp = window & (m["competition"].to_numpy() == m.at[i, "competition"])
        n_c = comp.sum()
        comp_par = (totals[comp].sum() + K_COMP * base) / (n_c + K_COMP)
        ven = same_src & (m["venue"].to_numpy() == m.at[i, "venue"])
        n_v = ven.sum()
        pars[i] = (totals[ven].sum() + K_VENUE * comp_par) / (n_v + K_VENUE)
    return pd.Series(pars, index=m["match_id"])


# ----------------------------------------------------------------- features
# Base features. The TypeScript port in src/lib/winprob.ts must match exactly.
def base_inning1(runs, wickets_left, balls_left, par):
    par_rate = par / 120.0
    projected = runs + par_rate * balls_left * (0.55 + 0.45 * wickets_left / 10.0)
    return np.column_stack(
        [
            projected / par - 1.0,  # ahead of / behind par, adjusted for wickets
            wickets_left / 10.0,
            balls_left / 120.0,
        ]
    )


def base_inning2(runs_needed, wickets_left, balls_left, par):
    par_rate = par / 120.0
    req_rate = runs_needed / np.maximum(balls_left, 1)
    difficulty = np.log(np.clip(req_rate / par_rate, 0.05, 20.0))
    return np.column_stack(
        [
            difficulty,  # >0: asking rate above what conditions usually give
            wickets_left / 10.0,
            balls_left / 120.0,
            np.sqrt(runs_needed / par),
        ]
    )


def poly_terms(n_base: int, degree: int) -> list[list[int]]:
    terms: list[list[int]] = []
    for d in range(1, degree + 1):
        terms.extend(list(t) for t in combinations_with_replacement(range(n_base), d))
    return terms


def expand(base: np.ndarray, terms: list[list[int]]) -> np.ndarray:
    return np.column_stack([np.prod(base[:, t], axis=1) for t in terms])


# ------------------------------------------------------------------ fitting
def fit_lr(base_tr, y_tr, degree):
    terms = poly_terms(base_tr.shape[1], degree)
    x = expand(base_tr, terms)
    mean, scale = x.mean(axis=0), x.std(axis=0)
    scale[scale == 0] = 1.0
    lr = LogisticRegression(C=1.0, max_iter=2000)
    lr.fit((x - mean) / scale, y_tr)
    return {"terms": terms, "mean": mean, "scale": scale, "coef": lr.coef_[0], "intercept": lr.intercept_[0]}


def predict_lr(model, base):
    x = (expand(base, model["terms"]) - model["mean"]) / model["scale"]
    return 1.0 / (1.0 + np.exp(-(x @ model["coef"] + model["intercept"])))


def metrics(y, p) -> dict:
    p = np.clip(p, 1e-6, 1 - 1e-6)
    return {
        "log_loss": round(float(log_loss(y, p)), 4),
        "brier": round(float(brier_score_loss(y, p)), 4),
        "auc": round(float(roc_auc_score(y, p)), 4),
    }


def calibration(y, p, bins=10) -> list[dict]:
    edges = np.linspace(0, 1, bins + 1)
    out = []
    for lo, hi in zip(edges[:-1], edges[1:]):
        sel = (p >= lo) & (p < hi if hi < 1 else p <= hi)
        if sel.sum():
            out.append({"bin": f"{lo:.1f}-{hi:.1f}", "n": int(sel.sum()), "predicted": round(float(p[sel].mean()), 3), "actual": round(float(y[sel].mean()), 3)})
    return out


def monotonic_violations_inning2(model) -> float:
    """Share of grid steps where more runs needed raises the chaser's win chance."""
    bad = total = 0
    for par in (120.0, 160.0, 200.0):
        for w in range(1, 11):
            for b in range(6, 121, 6):
                rn = np.arange(1, 251, dtype=float)
                p = predict_lr(model, base_inning2(rn, np.full_like(rn, w), np.full_like(rn, b), np.full_like(rn, par)))
                bad += int((np.diff(p) > 1e-4).sum())
                total += len(p) - 1
    return bad / total


def main() -> None:
    csv_path, out_dir, *demo_ids = sys.argv[1:]
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)

    df = pd.read_csv(csv_path)
    matches = df.drop_duplicates("match_id")[["match_id", "source", "competition", "date", "venue", "first_total"]]
    pars = compute_pars(matches)
    df["par"] = df["match_id"].map(pars)
    train = df[df["date"] < SPLIT_DATE]
    test = df[df["date"] >= SPLIT_DATE]
    print(f"train rows={len(train)} matches={train.match_id.nunique()} | test rows={len(test)} matches={test.match_id.nunique()}")

    report: dict = {"split_date": SPLIT_DATE, "train_matches": int(train.match_id.nunique()), "test_matches": int(test.match_id.nunique())}
    export: dict = {"version": 1, "split_date": SPLIT_DATE}
    lines = ["# Win-probability model report", "", f"Train: matches before {SPLIT_DATE} ({report['train_matches']}). Test: matches on or after it ({report['test_matches']}).", ""]

    for inning, builder, cols in (
        (1, base_inning1, ["runs", "wickets_left", "balls_left", "par"]),
        (2, base_inning2, ["runs_needed", "wickets_left", "balls_left", "par"]),
    ):
        tr, te = train[train.inning == inning], test[test.inning == inning]
        b_tr = builder(*(tr[c].to_numpy(dtype=float) for c in cols))
        b_te = builder(*(te[c].to_numpy(dtype=float) for c in cols))
        y_tr, y_te = tr["batting_won"].to_numpy(), te["batting_won"].to_numpy()

        results = {"baseline (always predict the average)": metrics(y_te, np.full(len(y_te), y_tr.mean()))}
        # without par: same features with a fixed par of 160
        b_tr_np = builder(*(tr[c].to_numpy(dtype=float) for c in cols[:-1]), np.full(len(tr), GLOBAL_PAR))
        b_te_np = builder(*(te[c].to_numpy(dtype=float) for c in cols[:-1]), np.full(len(te), GLOBAL_PAR))
        results["logistic, no conditions (par fixed at 160)"] = metrics(y_te, predict_lr(fit_lr(b_tr_np, y_tr, 2), b_te_np))

        candidates = {}
        for degree in (2, 3):
            model = fit_lr(b_tr, y_tr, degree)
            p = predict_lr(model, b_te)
            candidates[degree] = (model, p)
            results[f"logistic, degree {degree}, with par"] = metrics(y_te, p)

        gbm = HistGradientBoostingClassifier(max_iter=300, learning_rate=0.08, random_state=0)
        gbm.fit(tr[cols].to_numpy(dtype=float), y_tr)
        results["gradient boosting (reference, not exported)"] = metrics(y_te, gbm.predict_proba(te[cols].to_numpy(dtype=float))[:, 1])

        # prefer the simpler model unless degree 3 is clearly better
        d2, d3 = results["logistic, degree 2, with par"]["log_loss"], results["logistic, degree 3, with par"]["log_loss"]
        degree = 3 if d2 - d3 > 0.002 else 2
        model, p = candidates[degree]
        chosen = f"logistic, degree {degree}, with par"
        print(f"inning {inning}: chose {chosen}")
        for name, mt in results.items():
            print(f"  {name:48s} {mt}")

        entry = {
            "base_features": cols,
            "degree": degree,
            "terms": model["terms"],
            "mean": [round(float(v), 10) for v in model["mean"]],
            "scale": [round(float(v), 10) for v in model["scale"]],
            "coef": [round(float(v), 10) for v in model["coef"]],
            "intercept": round(float(model["intercept"]), 10),
        }
        export[f"inning{inning}"] = entry
        report[f"inning{inning}"] = {"chosen": chosen, "results": results, "calibration": calibration(y_te, p)}
        if inning == 2:
            report["inning2"]["monotonic_violation_rate"] = round(monotonic_violations_inning2(model), 5)

        lines += [f"## {'First innings' if inning == 1 else 'Chase'}", "", f"Chosen: **{chosen}**", "", "| Model | Log loss | Brier | AUC |", "|---|---|---|---|"]
        lines += [f"| {n} | {mt['log_loss']} | {mt['brier']} | {mt['auc']} |" for n, mt in results.items()]
        lines += ["", "Calibration on the test set (predicted vs actual win rate):", "", "| Bin | Balls | Predicted | Actual |", "|---|---|---|---|"]
        lines += [f"| {c['bin']} | {c['n']} | {c['predicted']} | {c['actual']} |" for c in report[f"inning{inning}"]["calibration"]]
        if inning == 2:
            lines += ["", f"Monotonicity check: more runs needed raises the chaser's chance in {report['inning2']['monotonic_violation_rate']:.3%} of grid steps."]
        lines.append("")

        # parity vectors for the TypeScript port
        sample = te.sample(n=min(150, len(te)), random_state=inning)
        b_s = builder(*(sample[c].to_numpy(dtype=float) for c in cols))
        p_s = predict_lr(model, b_s)
        export.setdefault("_vectors", []).extend(
            {"inning": inning, **{c: float(sample[c].iloc[i]) for c in cols}, "p": round(float(p_s[i]), 8)} for i in range(len(sample))
        )

    vectors = export.pop("_vectors")
    export["metrics"] = {k: report[k]["results"][report[k]["chosen"]] for k in ("inning1", "inning2")}
    (out / "winprob_model.json").write_text(json.dumps(export, indent=1))
    (out / "winprob_vectors.json").write_text(json.dumps(vectors))
    (out / "winprob_report.md").write_text("\n".join(lines))
    (out / "winprob_eval.json").write_text(json.dumps(report, indent=1))

    demo = {}
    for mid in demo_ids:
        key = next((k for k in pars.index if k.endswith(f":{mid}")), None)
        if key is None:
            print(f"demo match {mid} not in dataset")
            continue
        demo[mid] = round(float(pars[key]), 1)
    (out / "demo_pars.json").write_text(json.dumps(demo, indent=1))
    print("demo pars:", demo)


if __name__ == "__main__":
    main()
