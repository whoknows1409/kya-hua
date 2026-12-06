"""Find Cricsheet matches by date and teams.

Usage: python -I find_matches.py <data_dir> <YYYY-MM-DD> <team> [<team>]
"""
import json
import sys
from pathlib import Path


def main() -> None:
    data_dir, date, *teams = sys.argv[1:]
    wanted = {t.lower() for t in teams}
    for path in Path(data_dir).glob("*.json"):
        info = json.loads(path.read_text())["info"]
        if date not in info.get("dates", []):
            continue
        if wanted and not wanted <= {t.lower() for t in info["teams"]}:
            continue
        event = info.get("event", {})
        print(
            path.name,
            info["teams"],
            event.get("name"),
            event.get("match_number") or event.get("stage"),
            info.get("venue"),
            info.get("outcome"),
        )


if __name__ == "__main__":
    main()
