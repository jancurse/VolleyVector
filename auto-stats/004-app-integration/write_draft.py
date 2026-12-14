"""Write tracker draft files from task 003's cached touch lists. No calls are made.

Usage: write_draft.py SETTINGS [CLIP ...] [--video]
    SETTINGS   a folder of cache/gemini/touches/, such as two_gemini-4-hydrogen_2fps_think-low
    CLIP       clip names as in that folder (default: every clip it holds)
    --video    give times in seconds of the full video instead of the clip, as a set recorded from YouTube needs
Writes cache/drafts004/<SETTINGS>/<clip>.json in the tracker's draft format:
{"rallies": [{"start", "end", "serving", "contacts": [[time, side, skill], ...]}]}.
Load a file in the tracker under More actions, Draft.
"""

import argparse
import glob
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "002-gemini-video"))
import gemini  # noqa: E402

OUT = os.path.normpath(os.path.join(gemini.CACHE, "..", "drafts004"))


def draft(run, offset=0.0):
    rallies = []
    for r in run["rallies"]:
        if r.get("serve") is None:
            continue
        end = r["end"] if r.get("end") is not None else r["serve"]
        contacts = [[round(t["t"] + offset, 1), t["side"], t["skill"]] for t in r["touches"] if t.get("t") is not None]
        serving = r["serving"] if r.get("serving") in ("us", "them") else None
        rallies.append({"start": round(r["serve"] + offset, 1), "end": round(end + offset, 1), "serving": serving, "contacts": contacts})

    return {"rallies": rallies}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(usage=__doc__)
    parser.add_argument("settings")
    parser.add_argument("clips", nargs="*")
    parser.add_argument("--video", action="store_true")
    args = parser.parse_args()
    source = os.path.join(gemini.CACHE, "touches", args.settings)
    names = args.clips or sorted(os.path.basename(p)[:-5] for p in glob.glob(os.path.join(source, "*.json")) if not p.endswith(".raw.json"))
    set_files = {c[0]: c[2] for c in gemini.clips()}
    os.makedirs(os.path.join(OUT, args.settings), exist_ok=True)
    for name in names:
        offset = json.load(open(set_files[name]))["metadata"]["clip"]["offset"] if args.video else 0.0
        made = draft(json.load(open(os.path.join(source, name + ".json"))), offset)
        path = os.path.join(OUT, args.settings, name + (".video" if args.video else "") + ".json")
        json.dump(made, open(path, "w"))
        print(f"{name}: {len(made['rallies'])} rallies, {sum(len(r['contacts']) for r in made['rallies'])} contacts -> {path}")
