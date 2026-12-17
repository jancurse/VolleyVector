import { strFromU8, unzipSync } from "fflate";
import { expect, test } from "vitest";

import { renamePlayers } from "../../../src/stats/gameSets";
import { emptyData, parseImport } from "../../../src/stats/store";
import { parseTouchDraft, proposedMatch } from "../../../src/stats/astra/import";
import {
  coachPrompt,
  hasRotation,
  instructions,
  setContext,
  skillFilename,
  skillZip,
} from "../../../src/stats/astra/instructions";
import { RELEASE } from "../../../src/stats/astra/release";
import { addMark, dropMarks, withDraft, withoutDraft } from "../../../src/stats/setDraft";
import { toJson } from "../../../src/stats/exporters";
import type { RosterPlayer } from "../../../src/games/types";

const photo = "data:image/jpeg;base64,/9j/4AAQ";
const sample = () => JSON.parse(instructions("release").split("```json")[1].split("```")[0]);
const roster: RosterPlayer[] = ["Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta"].map((name, i) => ({
  name,
  id: name,
  number: i + 1,
  shortName: "",
  main: "outside",
  secondary: [],
  archived: false,
}));

test.each([false, true])("identifies the VolleyVector plugin and its download (development %s)", (dev) => {
  const zip = unzipSync(skillZip(dev));
  const manifest = JSON.parse(strFromU8(zip[".codex-plugin/plugin.json"]));
  const version = dev ? RELEASE + "-dev.1" : RELEASE;

  expect(skillFilename(dev)).toBe("volleyvector-touch-draft-" + version + ".zip");
  expect(manifest).toMatchObject({
    name: dev ? "volleyvector-touch-draft-dev" : "volleyvector-touch-draft",
    version,
    author: { name: "VolleyVector" },
    skills: "./skills/",
    interface: {
      displayName: dev ? "VolleyVector – Touch Draft (Development)" : "VolleyVector – Touch Draft",
      capabilities: [],
    },
  });
  for (const field of ["shortDescription", "longDescription", "developerName", "category"])
    expect(manifest.interface[field]).toMatch(/\S/);
  expect(manifest.interface.shortDescription.length).toBeLessThanOrEqual(30);
  for (const icon of ["logo", "composerIcon"])
    expect(strFromU8(zip[manifest.interface[icon].replace("./", "")])).toContain("<svg");
});

test("both packages and the full prompt share rules, examples and a release", () => {
  const regular = unzipSync(skillZip());
  const dev = unzipSync(skillZip(true));
  const rules = (s: string) => s.split("## Inspect the video")[1].split("## File and self-check")[0];
  const release = strFromU8(regular["skills/touch-draft/SKILL.md"]);
  const development = strFromU8(dev["skills/touch-draft-dev/SKILL.md"]);
  const full = coachPrompt("context", true);

  expect(rules(full)).toContain("Establish the winner before the reason");
  expect(rules(release)).toBe(rules(full));
  expect(rules(development)).toBe(rules(full));
  for (const [variant, body] of Object.entries({ release, development, standalone: full })) {
    const example = JSON.parse(body.split("```json")[1].split("```")[0]);

    expect(parseTouchDraft(example, emptyData()).astra).toMatchObject({ variant, release: RELEASE });
  }
  expect(regular["skills/touch-draft/check.py"]).toBeDefined();
  expect(regular["skills/touch-draft/check.py"]).toEqual(dev["skills/touch-draft-dev/check.py"]);
  expect(release).not.toContain("Review your work");
  expect(development).toContain("Review your work");
  expect(development).toContain("revision 1");
  expect(coachPrompt("context", true)).not.toContain("check.py");
});

test("the lineup and order switches disclose only the selected set context", () => {
  const data = emptyData(roster.map((p) => p.name));

  expect(hasRotation(data)).toBe(false);
  data.meta.lineup = [...data.players].reverse();
  data.meta.libero = "LiberoExample";
  expect(hasRotation(data)).toBe(true);
  for (const names of [true, false])
    for (const rotation of [true, false]) {
      const context = setContext(data, roster, names, rotation, 10, 100, 10);

      for (const full of [true, false]) {
        const s = coachPrompt(context, full);

        expect(s.includes("Alpha")).toBe(names);
        expect(s.includes("LiberoExample")).toBe(names && rotation);
        expect(s.includes("startingSlotsItoVI")).toBe(rotation);
      }
    }
  expect(proposedMatch({ id: "p", name: "Beta", number: 1 }, data, roster)).toBeUndefined();
  expect(proposedMatch({ id: "p", number: 1 }, data, roster)).toBe("Alpha");
});

test.each([RELEASE, "0.9.0", "1.10.0", undefined])(
  "keeps compatible instructions %s in working copies only",
  (release) => {
    const data = emptyData(["Alpha"]);
    const raw = { ...sample(), release };

    raw.players[0].photo = photo;
    const draft = parseTouchDraft(raw, data);

    expect(draft.astra.players[0].photo).toBe(photo);
    draft.astra.players[0].match = "Alpha";
    draft.contacts[1].override = "Alpha";
    draft.contacts[1].uncertain = ["time"];
    expect(draft.contacts[1].zone).toBe("5");
    data.draft = dropMarks(addMark(draft, 22));
    expect(parseImport(JSON.parse(toJson(data, []))).draft).toEqual(draft);
    expect(withoutDraft(data).draft).toBeUndefined();
    const theirs = draft.contacts.filter((c) => !c.player);

    expect(withDraft(data, { ...draft, contacts: theirs }).draft).toEqual({ rallies: draft.rallies, contacts: theirs });
    const renamed = renamePlayers(data, new Map([["Alpha", "Delta"]]));

    expect(renamed.draft?.astra?.players[0].match).toBe("Delta");
    expect(renamed.draft?.contacts[1].override).toBe("Delta");
    expect(() => parseTouchDraft(sample(), data)).toThrow(/destination/);
  }
);

test.each([
  { time: -1 },
  { time: 17 },
  { time: 13 },
  { side: "them" },
  { skill: "serve" },
  { skill: "dig" },
  { basis: "rotation" },
  { player: "unknown" },
  { uncertain: ["invented"] },
  { zone: 10 },
])("rejects an invalid contact %j without dropping it", (patch) => {
  const raw = sample();

  Object.assign(raw.rallies[0].contacts[1], patch);
  expect(() => parseTouchDraft(raw, emptyData())).toThrow(/rally 1 contact/);
});

test.each([
  "https://example.com/p1.jpg",
  "data:image/png;base64,iVBORw0KGgo=",
  "data:image/svg+xml;base64,PHN2Zz4=",
  photo.padEnd(20_001, "A"),
  7,
])("imports a draft without its unusable picture", (bad) => {
  const raw = sample();

  raw.players[0].photo = bad;
  expect(parseTouchDraft(raw, emptyData()).astra.players[0]).not.toHaveProperty("photo");
});

test("checks the clock, opening serve and decisive outcome", () => {
  const raw = sample();

  expect(() => parseTouchDraft(raw, emptyData(), 15)).toThrow(/clock/);
  raw.rallies[0].serving = "us";
  expect(() => parseTouchDraft(raw, emptyData())).toThrow(/serve/);
  raw.rallies[0].serving = "them";
  raw.rallies[0].ending = { result: "defended" };
  expect(() => parseTouchDraft(raw, emptyData())).toThrow(/result/);
  raw.rallies[0].ending = { winner: "them", reason: "ace" };
  expect(() => parseTouchDraft(raw, emptyData())).toThrow(/untouched/);
});

test("the next serving side constrains reasons without requiring one", () => {
  const raw = sample();
  const [first, second] = raw.rallies;

  expect(parseTouchDraft(raw, emptyData()).contacts.at(-1)?.ending).toBeUndefined();
  for (const ending of [{ result: "out" }, { winner: "them", reason: "kill" }]) {
    first.ending = ending;
    expect(() => parseTouchDraft(raw, emptyData())).toThrow(/next server/);
  }
  delete first.ending;
  expect(parseTouchDraft(raw, emptyData()).contacts).toHaveLength(5);
  second.serving = "them";
  second.contacts = [{ time: second.start, side: "them", skill: "serve" }];
  first.ending = { result: "out" };
  expect(parseTouchDraft(raw, emptyData()).contacts[3].ending).toEqual({ result: "out" });
});
