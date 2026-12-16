import { restoreSuggestions } from "./astra/import";
import type { AppData, DraftContact, DraftPlayer, DraftRally, MatchEvent, MatchMeta, SetDraft, Team } from "./types";

// The draft layer of a set: contacts that have a time and still need describing, and the rallies a model found.
// The recorder's own marks and a model's contacts are completed the same way. A model's answer enters a set through
// `parseTouchDraft` in `astra/import.ts`.

const OUR_SKILLS: readonly string[] = ["serve", "receive", "set", "attack", "block", "defense", "freeball"];

const isTeam = (value: unknown): value is Team => value === "us" || value === "them";
const isTime = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;
const byTime = (a: DraftContact, b: DraftContact): number => a.time - b.time || a.id - b.id;

/**
 * `data` with `draft`, or without one when it holds nothing. The people a model followed, and their photos, go with
 * their last contact.
 */
export function withDraft(data: AppData, draft: SetDraft | undefined): AppData {
  const { draft: _old, ...rest } = data;

  if (!draft || !(draft.rallies.length || draft.contacts.length)) return rest;

  const { astra: _people, ...found } = draft;

  return { ...rest, draft: draft.contacts.some((c) => c.player) ? draft : found };
}

/** A set without its draft, as its saved stats hold it. */
export const withoutDraft = (data: AppData): AppData => withDraft(data, undefined);

/** The draft of a set file: whatever of it reads as rallies and contacts, the rest left out. */
export function readDraft(raw: unknown): SetDraft | undefined {
  if (!raw || typeof raw !== "object") return undefined;

  const { rallies, contacts } = raw as { rallies?: unknown; contacts?: unknown };
  const list = (value: unknown): Record<string, unknown>[] =>
    Array.isArray(value) ? value.filter((v) => v && typeof v === "object") : [];

  return restoreSuggestions(raw, {
    rallies: list(rallies)
      .filter((r) => isTime(r.start) && isTime(r.end))
      .map((r) => ({ start: r.start as number, end: r.end as number, serving: isTeam(r.serving) ? r.serving : null })),
    contacts: list(contacts)
      .filter((c) => typeof c.id === "number" && isTime(c.time))
      .map((c) => ({
        id: c.id as number,
        time: c.time as number,
        ...(isTeam(c.side) && { side: c.side }),
        ...(OUR_SKILLS.includes(c.skill as string) && { skill: c.skill as DraftContact["skill"] }),
        ...(c.model === true && { model: true as const }),
      }))
      .sort(byTime),
  });
}

/** How long before a rally's serve the rally starts, and how long after its last touch it ends, in seconds. */
export const RALLY_LEAD = 3;
export const RALLY_TAIL = 1;

/**
 * The draft's rallies no play is recorded of yet: no touch of ours and no serve of theirs lies inside them. A point
 * or a substitution is not play, and may belong to the rally before.
 */
const openRallies = (data: AppData): DraftRally[] =>
  (data.draft?.rallies ?? []).filter(
    (r) =>
      !data.events.some(
        (e) =>
          (e.kind === "touch" || e.kind === "opponent") &&
          e.timestamp >= r.start - RALLY_LEAD &&
          e.timestamp <= r.end + RALLY_TAIL
      )
  );

/**
 * The draft without the rally whose serve is at `start`, for one a model found that is none. The contacts the model
 * placed in it go too, also one moved just outside it. The recorder's own marks stay.
 */
export function dropRally(draft: SetDraft | undefined, start: number): SetDraft | undefined {
  const dropped = draft?.rallies.find((r) => r.start === start);

  if (!draft || !dropped) return draft;

  const rallies = draft.rallies.filter((r) => r !== dropped);
  const inDropped = ({ time }: DraftContact): boolean =>
    time >= dropped.start - RALLY_LEAD &&
    time <= dropped.end + RALLY_TAIL &&
    !rallies.some((r) => time >= r.start && time <= r.end);

  return { ...draft, rallies, contacts: draft.contacts.filter((c) => !c.model || !inDropped(c)) };
}

/**
 * A serve for each rally of the draft that is not recorded yet, by the side the draft says serves it. The app's own
 * rally rules then count those rallies too: who serves a rally tells who won the one before. A stand-in goes once
 * anything of its rally is recorded. Their ids are negative, which no recorded event has.
 */
export const serveStandIns = (data: AppData): MatchEvent[] =>
  openRallies(data)
    .filter((r) => r.serving)
    .map((r, i) =>
      r.serving === "them"
        ? { kind: "opponent", id: -1 - i, timestamp: r.start, stat: "serve" }
        : // A serve result that scores no point, so the stand-in only opens its rally.
          { kind: "touch", id: -1 - i, timestamp: r.start, player: "", stat: "serve", zone: "", result: "dig23" }
    );

/** The contacts still to describe, in the order they happen. Of the opponent's, only a serve is one. */
export const pendingContacts = (data: AppData): DraftContact[] =>
  (data.draft?.contacts ?? []).filter((c) => c.side !== "them" || c.skill === "serve");

/** Someone a model followed, as the tracker shows them. */
export type DraftPerson = DraftPlayer & {
  label: string;
  /** When their contacts still to describe are, without those the recorder gave to another player. */
  times: number[];
};

/** The people a model followed. `match` is set only to a player the set still has. */
export const draftPeople = ({ draft, players }: AppData): DraftPerson[] =>
  (draft?.astra?.players ?? []).map((p, i) => ({
    ...p,
    match: players.find((name) => name === p.match),
    label: `Player ${i + 1}`,
    times: draft!.contacts.filter((c) => c.player === p.id && !c.override).map((c) => c.time),
  }));

/** The draft with one of its people named, or with no name for them. */
export const namePerson = (draft: SetDraft | undefined, id: string, match: string | undefined): SetDraft | undefined =>
  draft?.astra && {
    ...draft,
    astra: { ...draft.astra, players: draft.astra.players.map((p) => (p.id === id ? { ...p, match } : p)) },
  };

const nextId = (contacts: readonly DraftContact[]): number => Math.max(0, ...contacts.map((c) => c.id)) + 1;

/** The draft with a contact the recorder marked at `time`. */
export function addMark(draft: SetDraft | undefined, time: number): SetDraft {
  const contacts = draft?.contacts ?? [];

  return {
    ...draft,
    rallies: draft?.rallies ?? [],
    contacts: [...contacts, { id: nextId(contacts), time }].sort(byTime),
  };
}

/** The draft with one contact at another time. */
export const moveContact = (draft: SetDraft | undefined, id: number, time: number): SetDraft | undefined =>
  draft && { ...draft, contacts: draft.contacts.map((c) => (c.id === id ? { ...c, time } : c)).sort(byTime) };

export const removeContact = (draft: SetDraft | undefined, id: number): SetDraft | undefined =>
  draft && { ...draft, contacts: draft.contacts.filter((c) => c.id !== id) };

/** The draft without the recorder's own marks. */
export const dropMarks = (draft: SetDraft | undefined): SetDraft | undefined =>
  draft && { ...draft, contacts: draft.contacts.filter((c) => c.model) };

/** Where to jump for the next rally after `time` (or with -1 the one before), by the times of the rallies' serves. */
export function serveJump(serves: readonly number[], time: number, direction: 1 | -1 = 1): number | null {
  const starts = serves.map((serve) => Math.max(0, serve - RALLY_LEAD)).sort((a, b) => a - b);

  return (direction === 1 ? starts.find((s) => s > time + 0.5) : starts.reverse().find((s) => s < time - 0.5)) ?? null;
}

/** A time in seconds: a number, or text as seconds, MM:SS or H:MM:SS. */
export function readTime(value: unknown): number | null {
  if (isTime(value)) return value;
  if (typeof value !== "string" || !/^\d+(:\d{1,2}){0,2}(\.\d+)?s?$/.test(value.trim())) return null;

  return value
    .trim()
    .replace(/s$/, "")
    .split(":")
    .reduce((total, part) => total * 60 + parseFloat(part), 0);
}

const HALF = {
  near: 'Our team ("us") plays on the half of the court nearer to the camera. The opponent ("them") plays on the far half, beyond the net.',
  far: 'Our team ("us") plays on the far half of the court, beyond the net. The opponent ("them") plays on the half nearer to the camera.',
};

const TURN = {
  90: "The video is stored turned a quarter turn clockwise: turn it a quarter turn counterclockwise in your head, so the net runs across the picture.",
  180: "The video is stored upside down: turn it half a turn in your head.",
  270: "The video is stored turned a quarter turn counterclockwise: turn it a quarter turn clockwise in your head, so the net runs across the picture.",
};

/** The sentences that tell a model which half is ours and how the video is stored. */
export const sceneText = (meta: Pick<MatchMeta, "ourHalf" | "videoTurn">): string =>
  [HALF[meta.ourHalf ?? "near"], meta.videoTurn && TURN[meta.videoTurn]].filter(Boolean).join("\n");
