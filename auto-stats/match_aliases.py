"""Keep the local clip and cache filenames separate from the match labels in reports."""

import json
from functools import cache
from pathlib import Path


@cache
def aliases():
    path = Path(__file__).resolve().parents[2] / "data" / "match-aliases.json"
    return json.loads(path.read_text())


def match_alias(name):
    match = name.split("__")[0]
    if match.startswith("match-") and match[6:].isdigit():
        return match
    return aliases()[match]
