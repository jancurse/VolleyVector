import { describe, expect, test } from "vitest";

import { toJson } from "../../src/stats/exporters";
import { deriveRallies } from "../../src/stats/rallies";
import { addMark, dropMarks, dropRally, readTime, sceneText, serveJump, withoutDraft } from "../../src/stats/setDraft";
import { emptyData, initState, parseImport, reducer } from "../../src/stats/store";
import type { AppData, MatchEvent } from "../../src/stats/types";

const serve: MatchEvent = {
  kind: "touch",
  id: 1,
  timestamp: 12,
  player: "Mira",
  stat: "serve",
  result: "dig23",
  zone: "5",
};
const withEvents = (events: MatchEvent[], draft?: AppData["draft"]): AppData => ({
  ...emptyData(["Mira"]),
  events,
  ...(draft && { draft }),
});

describe("a set file from before the draft", () => {
  // As the tracker exported it before this layer existed: no draft, no opponent touches, no video details.
  const file = {
    version: 2,
    metadata: {
      setNumber: "1",
      homeTeam: "Eagles",
      awayTeam: "Riverside",
      date: "2026-10-30",
      youtubeUrl: "https://youtu.be/abcdefghijk",
      firstServe: null,
      startRotation: 1,
      lineup: [],
      libero: "",
      exportedAt: "2026-10-30T20:00:00.000Z",
    },
    players: ["Mira", "Suki"],
    events: [
      { kind: "touch", id: 1, timestamp: 12, player: "Mira", stat: "serve", result: "ace", zone: "5" },
      { kind: "point", id: 2, timestamp: 40, winner: "them", reason: "kill" },
      { kind: "sub", id: 3, timestamp: 41, out: "Mira", in: "Suki" },
    ],
    stats: [
      {
        rally: 1,
        serving: "us",
        rotation: 1,
        rallyWinner: "us",
        scoreUs: 1,
        scoreThem: 0,
        timestamp: 12,
        server: "",
        id: 1,
        player: "Mira",
        stat: "serve",
        result: "ace",
        zone: "5",
        reason: "",
      },
    ],
    rallies: [
      {
        index: 1,
        startTime: 12,
        endTime: 12,
        serving: "us",
        rotation: 1,
        court: null,
        winner: "us",
        scoreUs: 1,
        scoreThem: 0,
        touches: 1,
      },
      {
        index: 2,
        startTime: 12,
        endTime: 40,
        serving: "us",
        rotation: 1,
        court: null,
        winner: "them",
        scoreUs: 1,
        scoreThem: 1,
        touches: 0,
      },
    ],
  };

  test("loads and exports unchanged", () => {
    const data = parseImport(file);
    const out = JSON.parse(toJson(data, deriveRallies(data.events, data.meta)));

    expect(data).not.toHaveProperty("draft");
    expect({ ...out, metadata: { ...out.metadata, exportedAt: file.metadata.exportedAt } }).toEqual(file);
  });
});

describe("the draft in a set", () => {
  test("a set file keeps its draft and video details, and drops what it cannot read of them", () => {
    const data = parseImport({
      version: 2,
      events: [{ kind: "opponent", id: 1, timestamp: 3, stat: "serve" }],
      metadata: { ourHalf: "far", videoTurn: 90 },
      draft: {
        rallies: [{ start: 3, end: 9, serving: "them" }, { end: 4 }],
        contacts: [{ id: 1, time: 5 }, { time: "x" }],
      },
    });

    expect(data.meta).toMatchObject({ ourHalf: "far", videoTurn: 90 });
    expect(data.draft).toEqual({ rallies: [{ start: 3, end: 9, serving: "them" }], contacts: [{ id: 1, time: 5 }] });
    expect(JSON.parse(toJson(data, deriveRallies(data.events, data.meta))).draft).toEqual(data.draft);
  });

  test("describing a contact takes it out of the draft, and undo puts it back", () => {
    let state = initState(withEvents([], addMark(addMark(undefined, 12), 14)));

    state = reducer(state, { type: "addEvent", event: serve, contact: 1 });
    expect(state.data.draft?.contacts).toEqual([{ id: 2, time: 14 }]);

    state = reducer(state, { type: "setDraft", draft: undefined });
    expect(state.data).not.toHaveProperty("draft");

    state = reducer(reducer(state, { type: "undo" }), { type: "undo" });
    expect(state.data.draft?.contacts).toHaveLength(2);
  });
});

test.each([
  [21, 21],
  ["00:21", 21],
  ["0:24.5", 24.5],
  ["1:02:03", 3723],
  ["90s", 90],
  ["soon", null],
  [-1, null],
])("reads the time %j as %j seconds", (value, seconds) => {
  expect(readTime(value)).toBe(seconds);
});

test.each([
  { time: 0, direction: 1, to: 7 },
  { time: 10, direction: 1, to: 27 },
  { time: 100, direction: 1, to: null },
  { time: 20, direction: -1, to: 7 },
] as const)("from $time s, the rally in direction $direction starts at $to, 3 s before its serve", (jump) => {
  expect(serveJump([10, 30], jump.time, jump.direction)).toBe(jump.to);
});

test.each([
  { start: 10, left: [3, 4, 5, 6] },
  { start: 20, left: [1, 2, 5, 6] },
  { start: 50, left: [1, 2, 3, 4, 6] },
  { start: 99, left: [1, 2, 3, 4, 5, 6] },
])("removing the rally at $start s takes its imported contacts along and keeps the rest", ({ start, left }) => {
  const model = true as const;
  const draft = {
    // The second rally starts 2 s after the first ends, so its lead reaches the first one's last touch.
    rallies: [10, 20, 50].map((s) => ({ start: s, end: s + 8, serving: "us" as const })),
    contacts: [
      { id: 1, time: 10, model },
      { id: 2, time: 18, model },
      // Moved to just before the serve the model gave.
      { id: 3, time: 19.5, model },
      { id: 4, time: 26, model },
      { id: 5, time: 50, model },
      // The recorder's own mark.
      { id: 6, time: 52 },
    ],
  };

  expect(dropRally(draft, start)?.contacts.map((c) => c.id)).toEqual(left);
});

test("the scene names our half and how the video is turned", () => {
  expect(sceneText({ ourHalf: "far" })).toMatch(/plays on the far half/);
  expect(sceneText({ ourHalf: "near", videoTurn: 90 })).toMatch(/nearer to the camera[\s\S]*quarter turn clockwise/);
});

describe("clearing the draft", () => {
  const draft = {
    rallies: [{ start: 10, end: 18, serving: "us" as const }],
    contacts: [
      { id: 1, time: 11 },
      { id: 2, time: 12, model: true as const },
    ],
  };

  test("clearing the marks keeps what a model placed", () => {
    expect(dropMarks(draft)).toEqual({ rallies: draft.rallies, contacts: [draft.contacts[1]] });
  });

  test("a set without its draft is what its saved stats hold", () => {
    expect(withoutDraft(withEvents([serve], draft))).toEqual(withEvents([serve]));
  });
});
