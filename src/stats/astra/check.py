"""Run with python3 check.py draft.json [video_duration_seconds]."""
import json
import math
import re
import sys

results = {
    "serve": ("ace", "out", "net"), "receive": ("error",), "defense": ("error",),
    "set": ("over_score", "error", "handling"), "block": ("kill", "tool", "net"),
    "attack": ("kill", "block_tool", "block_kill", "out", "net", "handling"),
    "freeball": ("point", "out", "net", "handling"),
}
points = {"us": ("serve_error", "attack_error", "fault", "other"), "them": ("ace", "kill", "other")}


def require(ok, field):
    if not ok:
        raise ValueError(field)


def time(value):
    return type(value) in (int, float) and math.isfinite(value) and value >= 0


def string(value):
    return isinstance(value, str) and value.strip()


def photo(value):
    return string(value) and len(value) <= 20000 and re.fullmatch(r"data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+=*", value)


def check(data, duration):
    require(type(data["format"]) is int and data["format"] == 1, "format")
    require(data["variant"] in ("release", "standalone", "development"), "variant")
    version = data["release"].split(".")
    require(len(version) == 3 and all(v.isdecimal() for v in version), "release")
    if data["variant"] == "development":
        require(type(data["revision"]) is int and data["revision"] > 0, "revision")
    else:
        require("revision" not in data, "revision")
    ids = set()
    require(isinstance(data["players"], list), "players")
    for p in data["players"]:
        require(string(p["id"]) and p["id"] not in ids, "player id")
        ids.add(p["id"])
        require(p["number"] is None or type(p["number"]) is int and p["number"] >= 0, "number")
        require("name" not in p or string(p["name"]), "name")
        require("role" not in p or p["role"] in ("setter","outside","middle","opposite","libero"), "role")
        require("slot" not in p or type(p["slot"]) is int and 1 <= p["slot"] <= 6, "slot")
        require("photo" not in p or photo(p["photo"]), "photo of " + p["id"])
    last = -1
    rallies = data["rallies"]
    require(isinstance(rallies, list) and rallies, "rallies")
    for i, r in enumerate(rallies, 1):
        at = f"Rally {i} "
        a, b = r["start"], r["end"]
        require(time(a) and time(b) and last < a <= b <= duration, at + "times")
        last = b
        cs = r["contacts"]
        require(isinstance(cs, list) and cs and cs[0]["time"] == a and cs[0]["side"] == r["serving"], at + "serve")
        t = a
        for j, c in enumerate(cs):
            where = at + f"contact {j+1} "
            require(time(c["time"]) and t <= c["time"] <= b, where + "time")
            t = c["time"]
            require(c["skill"] in results and (j == 0) == (c["skill"] == "serve"), where + "skill")
            flags = c.get("uncertain", [])
            require(isinstance(flags, list) and all(f in ("time", "contact", "skill") for f in flags), where + "uncertainty flags")
            if c["side"] == "us":
                require(c["player"] in ids and c["basis"] in ("video", "rotation", "review"), where + "player")
                require(c["basis"] != "rotation" or j == 0, where + "basis")
                require("zone" not in c or type(c["zone"]) is int and 0 <= c["zone"] <= 9, where + "zone")
            else:
                require(c["side"] == "them" and j == 0 and "player" not in c and "basis" not in c, where + "side")
        if "ending" in r:
            e = r["ending"]
            if "result" in e:
                require(set(e) == {"result"} and cs[-1]["side"] == "us" and e["result"] in results[cs[-1]["skill"]], at + "result")
                winner = "us" if e["result"] in ("ace","kill","over_score","point","block_tool") else "them"
            else:
                winner = e["winner"]
                require(set(e) == {"winner","reason"} and e["reason"] in points[winner], at + "point")
                require(e["reason"] not in ("ace","serve_error") or len(cs) == 1 and r["serving"] == "them", at + "untouched serve")
            require(i == len(rallies) or rallies[i]["serving"] == winner, at + "winner conflicts with next serve")


if __name__ == "__main__":
    try:
        with open(sys.argv[1], encoding="utf-8") as source:
            check(json.load(source), float(sys.argv[2]) if len(sys.argv) > 2 else math.inf)
    except (ValueError, TypeError, KeyError, IndexError, AttributeError, OSError) as error:
        sys.exit(f"Invalid draft: {error}")
    print("Valid structure. Check the play against the video.")
