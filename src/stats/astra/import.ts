import { POSITIONS } from "../../games/types";
import type { RosterPlayer } from "../../games/types";
import { POINT_REASONS, resultsFor } from "../codes";
import type { AppData, AstraInfo, DraftContact, DraftPlayer, SetDraft, Team } from "../types";

function requireField(ok: unknown, field: string): asserts ok {
  if (!ok) throw new Error("Check " + field + ".");
}
const text = (x: unknown): x is string => typeof x === "string" && !!x.trim();
const time = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0;
const side = (x: unknown): x is Team => x === "us" || x === "them";
const skill = (x: unknown): x is NonNullable<DraftContact["skill"]> =>
  typeof x === "string" && ["serve", "receive", "set", "attack", "block", "defense", "freeball"].includes(x);
const basis = (x: unknown): x is NonNullable<DraftContact["basis"]> =>
  x === "review" || x === "video" || x === "rotation";
const zone = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= 9;
/** A JPEG small enough to be saved with every change to the set. `/9j/` is how one starts in base64. */
const isPhoto = (x: unknown): x is string =>
  typeof x === "string" && x.length <= 20_000 && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(x);
const obj = (x: unknown): Record<string, unknown> => {
  requireField(x && typeof x === "object" && !Array.isArray(x), "the draft structure");

  return x as Record<string, unknown>;
};

function info(raw: unknown, saved: boolean): AstraInfo {
  const { format, players, variant, release, revision } = obj(raw);

  requireField(format === 1, "the draft format. This version reads format 1");
  requireField(Array.isArray(players), "the player list");
  requireField(
    variant === undefined || variant === "development" || variant === "release" || variant === "standalone",
    "the instruction variant"
  );
  requireField(release === undefined || (text(release) && /^\d+\.\d+\.\d+$/.test(release)), "the instruction version");
  requireField(
    variant === "development"
      ? typeof revision === "number" && Number.isSafeInteger(revision) && revision > 0
      : revision === undefined,
    "the development revision"
  );
  const ids = new Set<string>();

  return {
    format,
    variant,
    release,
    ...(typeof revision === "number" && { revision }),
    players: players.map((item: unknown, i: number) => {
      const { id, number, name, role, slot, photo, match } = obj(item);
      const who = "player " + (i + 1);

      requireField(
        text(id) &&
          !ids.has(id) &&
          (number === null || (typeof number === "number" && Number.isSafeInteger(number) && number >= 0)),
        who + " ID and jersey number"
      );
      ids.add(id);
      requireField(
        (role === undefined || POSITIONS.some((p) => p === role)) &&
          (slot === undefined || (typeof slot === "number" && Number.isInteger(slot) && slot >= 1 && slot <= 6)) &&
          (name === undefined || text(name)),
        "the name or position for " + who
      );

      return {
        id,
        number,
        ...(text(role) && { role }),
        ...(typeof slot === "number" && { slot }),
        ...(text(name) && { name }),
        // A picture only helps to name them, so a bad one is left out and the draft still imports.
        ...(isPhoto(photo) && { photo }),
        ...(saved && text(match) && { match }),
      };
    }),
  };
}

function uncertainty(value: unknown, where: string): string[] | undefined {
  if (value === undefined) return;
  requireField(
    Array.isArray(value) && value.every((v) => ["time", "contact", "skill"].includes(v)),
    where + "uncertainty flags"
  );

  return value;
}

function readEnding(raw: unknown, c: DraftContact, detailed: boolean, where: string): DraftContact["ending"] {
  if (raw === undefined) return;
  const e = obj(raw);

  if ("result" in e) {
    const result = resultsFor(c.skill ?? "", detailed).find((r) => r.id === e.result);

    requireField(Object.keys(e).length === 1 && c.side === "us" && result?.point, where + "final result");

    return { result: result.id };
  }
  const { winner, reason } = e;

  requireField(
    Object.keys(e).length === 2 && side(winner) && text(reason) && POINT_REASONS[winner].some((p) => p.id === reason),
    where + "point reason"
  );
  requireField((reason !== "ace" && reason !== "serve_error") || c.side === "them", where + "untouched serve");

  return { winner, reason };
}

export function parseTouchDraft(raw: unknown, data: AppData, duration = 0): SetDraft & { astra: AstraInfo } {
  requireField(!data.draft && !data.events.length, "the destination. Import only into a set without a draft or events");
  const astra = info(raw, false);
  const list = obj(raw).rallies;

  requireField(Array.isArray(list) && list.length, "the rally list");
  const contacts: DraftContact[] = [];
  let last = -1;
  const rallies = list.map((item: unknown, i: number) => {
    const { start, end, serving, contacts: rows, ending } = obj(item);
    const where = "rally " + (i + 1) + " ";

    requireField(
      time(start) && time(end) && start > last && end >= start && (!duration || end <= duration),
      where + "times and video clock"
    );
    requireField(side(serving) && Array.isArray(rows) && rows.length, where + "server and contacts");
    requireField(
      i > 0 || !data.meta.firstServe || data.meta.firstServe === serving,
      "the set’s first server and the draft’s first rally"
    );
    last = end;
    let t = start;

    for (const [j, row] of rows.entries()) {
      const c = obj(row);
      const at = where + "contact " + (j + 1) + " ";

      requireField(time(c.time) && c.time >= t && c.time <= end, at + "time");
      requireField(
        side(c.side) &&
          skill(c.skill) &&
          (j === 0
            ? c.skill === "serve" && c.time === start && c.side === serving
            : c.skill !== "serve" && c.side === "us"),
        at + "side, serve and skill"
      );
      t = c.time;
      const contact: DraftContact = {
        id: contacts.length + 1,
        time: t,
        side: c.side,
        skill: c.skill,
        model: true,
        ...(c.uncertain !== undefined && { uncertain: uncertainty(c.uncertain, at) }),
      };

      if (c.side === "us") {
        requireField(
          text(c.player) &&
            astra.players.some((p) => p.id === c.player) &&
            basis(c.basis) &&
            (c.basis !== "rotation" || !j),
          at + "player and evidence"
        );
        contact.player = c.player;
        contact.basis = c.basis;
        requireField(c.zone === undefined || zone(c.zone), at + "zone");
        if (c.zone !== undefined) contact.zone = String(c.zone);
      } else requireField(c.player === undefined && c.basis === undefined, at + "opponent serve");
      contacts.push(contact);
    }
    const final = contacts[contacts.length - 1];

    if (ending !== undefined) {
      const hint = readEnding(ending, final, !!data.meta.detailed, where);

      if (hint) {
        const winner =
          "winner" in hint
            ? hint.winner
            : resultsFor(final.skill ?? "", data.meta.detailed).find((r) => r.id === hint.result)?.point;

        requireField(
          i === list.length - 1 || obj(list[i + 1]).serving === winner,
          where + "ending against the next server"
        );
        final.ending = hint;
      }
    }

    return { start, end, serving };
  });

  return { astra, rallies, contacts };
}

export function restoreSuggestions(raw: unknown, draft: SetDraft): SetDraft {
  const source = obj(raw);

  if (!source.astra) return draft;
  const astra = info(source.astra, true);
  const rows = new Map(
    (Array.isArray(source.contacts) ? source.contacts : []).map((row: unknown) => {
      const c = obj(row);

      return [c.id, c] as const;
    })
  );

  return {
    ...draft,
    astra,
    contacts: draft.contacts.map((c) => {
      const row = rows.get(c.id);

      if (!row) return c;

      return {
        ...c,
        ...(text(row.player) &&
          astra.players.some((p) => p.id === row.player) &&
          basis(row.basis) && { player: row.player, basis: row.basis }),
        ...(text(row.zone) && /^\d$/.test(row.zone) && { zone: row.zone }),
        ...(row.uncertain !== undefined && { uncertain: uncertainty(row.uncertain, "saved ") }),
        ...(text(row.override) && { override: row.override }),
        ...(row.ending !== undefined && { ending: readEnding(row.ending, c, true, "saved ") }),
      };
    }),
  };
}

export function proposedMatch(p: DraftPlayer, data: AppData, roster: readonly RosterPlayer[]): string | undefined {
  const norm = (n: string) => n.trim().toLowerCase();

  if (
    p.name &&
    p.number !== null &&
    roster.some(
      (r) =>
        r.number === p.number && data.players.some((n) => norm(n) === norm(r.name)) && norm(r.name) !== norm(p.name!)
    )
  )
    return;
  const candidates = data.players.filter((name) => {
    const rows = roster.filter((r) => norm(r.name) === norm(name));

    if (p.name && norm(p.name) !== norm(name)) return false;
    if (p.slot && data.meta.lineup[p.slot - 1] && data.meta.lineup[p.slot - 1] !== name) return false;
    if (p.number !== null && rows.length) return rows.length === 1 && rows[0].number === p.number;

    return !!p.name || (p.role === "libero" && data.meta.libero === name);
  });

  return candidates.length === 1 ? candidates[0] : undefined;
}
