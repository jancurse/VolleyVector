"""Task 003's per-rally call sent a YouTube link instead of an uploaded file.

Usage: youtube.py probe URL [--start S]
       youtube.py run CLIP URL [--turn] [--fps N] [--limit N]
    probe    one call on 10 s of the video from --start (default 60), to see whether the link and offsets are taken
    run      the second pass of touches.py for CLIP: one call per cached rally, on the stretch of the YouTube video
             that holds it (the clip's offset in the full video is added). The rallies come from the cache, no call
    --turn   tell the model the video is stored turned a quarter turn, for a clip listed in touches.SIDEWAYS
    --limit  only the first N rallies
Answers are cached in cache/gemini/touches/yt_<settings>/, in touches.py's format, so report.py scores them.
Prints tokens and cost.
"""

import argparse
import concurrent.futures
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "003-rally-touches"))
import touches as t  # noqa: E402

gemini, rallies = t.gemini, t.gemini_rallies
MODEL = "gemini-4-hydrogen"
TURN = "The video is stored turned a quarter turn: the top of the court scene points to the side of the picture. Turn it upright in your head before you judge which half is near and which is far."


def interaction(path, video, text):
    args = argparse.Namespace(model=MODEL, thinking="low")

    return t.ask(args, path, video, text)


def probe(args):
    video = {"type": "video", "uri": args.url, "resolution": "low", "processing": {"type": "static", "fps": 1, "start_offset": f"{args.start:g}s", "end_offset": f"{args.start + 10:g}s"}}
    body = {"model": MODEL, "input": [video, {"type": "text", "text": "In one sentence, what does this video show? Then give its length in seconds as you see it."}], "generation_config": {"thinking_level": "low"}}
    status, _, answer = gemini.call("POST", f"{gemini.API}/v1beta/interactions", body, {"Content-Type": "application/json"}, timeout=600)
    print("HTTP", status)
    if status != 200:
        print(json.dumps(answer)[:1500])
        return
    usage = t.usage_of([answer])
    print(t.text_of(answer))
    print(usage, f"${t.cost(MODEL, usage):.4f}")


def run(args):
    name = args.clip
    first = argparse.Namespace(model=MODEL, res="low", fps=1.0, nosound=False, agentic=False, thinking=None, run=1)
    found = rallies.detections(first, name)
    offset = json.load(open({c[0]: c[2] for c in gemini.clips()}[name]))["metadata"]["clip"]["offset"]
    serves, ends = sorted(found["serves"]), sorted(found["rally_ends"])
    spans = []
    for i, serve in enumerate(serves):
        nxt = serves[i + 1] if i + 1 < len(serves) else serve + 60
        spans.append((serve, next((e for e in ends if serve < e < nxt), min(serve + 30, nxt - 3))))
    spans = spans[: args.limit] if args.limit else spans
    settings = f"yt_{MODEL}_{args.fps:g}fps" + ("_turn" if args.turn else "") + "_think-low"
    text = t.prompt(t.TWO, name, False, "seconds")
    if args.turn:
        text = text.replace(t.HALF[t.side(name)], TURN + "\n" + t.HALF[t.side(name)])

    def rally(item):
        i, (serve, end) = item
        start = max(0.0, serve - t.BEFORE)
        video = {
            "type": "video",
            "uri": args.url,
            "resolution": "low",
            "processing": {"type": "static", "fps": args.fps, "start_offset": f"{start + offset:g}s", "end_offset": f"{end + t.AFTER + offset:g}s"},
        }
        answer = interaction(os.path.join(t.OUT, settings, name, f"{i:02d}.raw.json"), video, text)
        got = t.parse(t.text_of(answer))

        return {"serve": serve, "end": end, "serving": got.get("serving"), "touches": t.touches(got.get("touches"), start)}, answer

    with concurrent.futures.ThreadPoolExecutor(8) as pool:
        done = list(pool.map(rally, enumerate(spans)))
    usage = t.usage_of([a for _, a in done])
    det = {"rallies": [r for r, _ in done], "usage": usage, "calls": len(done), "cost_usd": t.cost(MODEL, usage), "rallies_cost_usd": 0.0}
    json.dump(det, open(os.path.join(t.OUT, settings, name + ".json"), "w"))
    print(f"== {settings} {name}: rallies {len(done)}, touches {sum(len(r['touches']) for r in det['rallies'])}, {usage}, ${det['cost_usd']:.3f}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(usage=__doc__)
    sub = parser.add_subparsers(dest="mode", required=True)
    p = sub.add_parser("probe")
    p.add_argument("url")
    p.add_argument("--start", type=float, default=60)
    r = sub.add_parser("run")
    r.add_argument("clip")
    r.add_argument("url")
    r.add_argument("--turn", action="store_true")
    r.add_argument("--fps", type=float, default=2.0)
    r.add_argument("--limit", type=int)
    args = parser.parse_args()
    (probe if args.mode == "probe" else run)(args)
