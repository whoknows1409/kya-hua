"""Turn Cricsheet T20 JSON files into one row per ball for win-probability training.

Usage: python -I build_dataset.py <out_csv_gz> <data_dir> [<data_dir> ...]

Kept: men's 20-over matches with a winner decided without DLS, two innings,
no reduced target. Each row is the match state right after a delivery
(plus the state before the first ball), labelled with whether the batting
team went on to win. Terminal states (target reached, all out, overs done)
are dropped: the app handles those with rules, not the model.
"""
import json
import sys
from pathlib import Path

import pandas as pd

NOT_A_DISMISSAL = {"retired hurt", "retired not out"}


def innings_rows(innings: dict, inning_no: int, target: int | None) -> tuple[list[dict], int]:
    """Rows for one innings, and the innings total."""
    rows: list[dict] = []
    runs = wickets = legal = 0

    def emit() -> None:
        balls_left = 120 - legal
        if wickets >= 10 or balls_left <= 0:
            return
        if target is not None and runs >= target:
            return
        rows.append(
            {
                "inning": inning_no,
                "runs": runs,
                "wickets_left": 10 - wickets,
                "balls_left": balls_left,
                "runs_needed": (target - runs) if target is not None else None,
            }
        )

    emit()
    for over in innings["overs"]:
        for d in over["deliveries"]:
            runs += d["runs"]["total"]
            extras = d.get("extras", {})
            if "wides" not in extras and "noballs" not in extras:
                legal += 1
            for w in d.get("wickets", []):
                if w.get("kind") not in NOT_A_DISMISSAL:
                    wickets += 1
            emit()
    return rows, runs


def match_rows(path: Path, source: str) -> list[dict]:
    m = json.loads(path.read_text())
    info = m["info"]
    if info.get("gender") != "male" or info.get("overs") != 20:
        return []
    if info.get("balls_per_over", 6) != 6:
        return []
    outcome = info.get("outcome", {})
    winner = outcome.get("winner")
    if not winner or "method" in outcome:
        return []
    innings = [i for i in m.get("innings", []) if not i.get("super_over")]
    if len(innings) != 2:
        return []
    target_info = innings[1].get("target")
    if target_info and target_info.get("overs", 20) != 20:
        return []

    first, first_total = innings_rows(innings[0], 1, None)
    target = target_info["runs"] if target_info else first_total + 1
    if target != first_total + 1:
        return []  # penalty-adjusted or reduced target: skip to stay clean
    second, _ = innings_rows(innings[1], 2, target)

    venue = info.get("venue", "").split(",")[0].strip()
    base = {
        "match_id": f"{source}:{path.stem}",
        "source": source,
        "competition": info.get("event", {}).get("name", source),
        "season": str(info.get("season")),
        "date": info["dates"][0],
        "venue": venue,
        "first_total": first_total,
    }
    out = []
    for inning, rows in ((1, first), (2, second)):
        batting = innings[inning - 1]["team"]
        for r in rows:
            out.append({**base, **r, "batting_won": int(batting == winner)})
    return out


def main() -> None:
    out_path, *dirs = sys.argv[1:]
    all_rows: list[dict] = []
    kept = seen = 0
    for d in dirs:
        source = Path(d).name
        for path in sorted(Path(d).glob("*.json")):
            seen += 1
            rows = match_rows(path, source)
            if rows:
                kept += 1
                all_rows.extend(rows)
    df = pd.DataFrame(all_rows)
    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(out_path, index=False, compression="gzip")
    print(f"matches seen={seen} kept={kept} rows={len(df)} -> {out_path}")


if __name__ == "__main__":
    main()
