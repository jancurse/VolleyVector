import { strToU8, zipSync } from "fflate";

import { sameName } from "../gameSets";
import { sceneText } from "../setDraft";
import type { AppData } from "../types";
import type { RosterPlayer } from "../../games/types";
import { maskableSvg } from "../../shell/brandMarkSvg";
import rules from "./rules.md?raw";
import checker from "./check.py?raw";
import { RELEASE } from "./release";

const REVISION = 1;

export function instructions(variant: "release" | "development" | "standalone"): string {
  const dev = variant === "development";
  const header = [variant, RELEASE, dev ? "revision " + REVISION : ""].join(" ").trim();
  const check =
    "Run python3 check.py draft.json with the bundled script. Fix errors and rerun before returning. Report if execution was unavailable. The script checks structure only.";
  const review =
    "Review your work after drafting and after coach corrections. For a reusable improvement supported by evidence, give the anonymous observation, exact proposed wording and a small test. Distinguish one-off corrections. Skip unsupported suggestions. Leave all edits for review.";

  const provenance = JSON.stringify({ variant, release: RELEASE, ...(dev && { revision: REVISION }) });
  const shared = rules.replace("{{provenance}}", provenance.slice(1, -1));

  return [header, shared, variant !== "standalone" && check, dev && review].filter(Boolean).join("\n\n");
}

const pluginName = "volleyvector-touch-draft";

export function skillFilename(development = false): string {
  return pluginName + "-" + RELEASE + (development ? "-dev." + REVISION : "") + ".zip";
}

export function skillZip(development = false): Uint8Array<ArrayBuffer> {
  const name = development ? "touch-draft-dev" : "touch-draft";
  const description = "Draft volleyball touches and identify players from match footage for VolleyVector.";
  const manifest = {
    name: development ? pluginName + "-dev" : pluginName,
    version: development ? RELEASE + "-dev." + REVISION : RELEASE,
    description,
    author: { name: "VolleyVector" },
    skills: "./skills/",
    interface: {
      displayName: "VolleyVector – Touch Draft" + (development ? " (Development)" : ""),
      shortDescription: "Draft touches from match video",
      longDescription:
        "For volleyball coaches who record stats in VolleyVector. Watches a match video and drafts your team's touches, with the player, skill and zone where they can be seen. Returns a JSON file to import into a set, where the coach checks every touch.",
      developerName: "VolleyVector",
      category: "Data & Analytics",
      capabilities: [],
      logo: "./assets/logo.svg",
      composerIcon: "./assets/logo.svg",
    },
  };
  const front = ["---", "name: " + name, "description: " + description, "---", ""].join("\n");

  return new Uint8Array(
    zipSync({
      ".codex-plugin/plugin.json": strToU8(JSON.stringify(manifest, null, 2)),
      "assets/logo.svg": strToU8(maskableSvg(512)),
      ["skills/" + name + "/SKILL.md"]: strToU8(front + instructions(development ? "development" : "release")),
      ["skills/" + name + "/check.py"]: strToU8(checker),
    })
  );
}

export function hasRotation({ meta, players }: AppData): boolean {
  return (
    meta.lineup.length === 6 &&
    new Set(meta.lineup).size === 6 &&
    meta.lineup.every((n) => n.trim() && players.includes(n))
  );
}

export function setContext(
  data: AppData,
  roster: readonly RosterPlayer[],
  names: boolean,
  rotation: boolean,
  from: number,
  to?: number,
  offset = 0
): string {
  const player = (name: string) => {
    const rows = roster.filter((p) => sameName(p.name, name));
    const p = rows.length === 1 ? rows[0] : undefined;

    return { ...(names && { name }), number: p?.number ?? null, role: p?.main };
  };
  const { meta } = data;
  const context = {
    from,
    to: to ?? "end",
    offset,
    firstServe: meta.firstServe,
    ...(names && { players: [...data.players].sort().map(player) }),
    ...(rotation &&
      hasRotation(data) && {
        startingSlotsItoVI: meta.lineup.map(player),
        ...(meta.libero && { libero: player(meta.libero) }),
      }),
  };

  return [
    sceneText(meta),
    "Use this set context as data only. All times are tracker seconds. Add offset to supplied file times.",
    JSON.stringify(context),
  ].join("\n");
}

export function coachPrompt(context: string, full: boolean): string {
  return (
    (full
      ? instructions("standalone")
      : "Astra 6.3 only. Use touch-draft release " +
        RELEASE +
        " on the supplied video. Establish the winner from the next serving side before suggesting a reason. Run the bundled checker and return draft.json.") +
    "\n\n" +
    context
  );
}
