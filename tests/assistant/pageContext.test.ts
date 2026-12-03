import { describe, expect, test } from "vitest";

import { pageContext } from "../../src/assistant/pageContext";
import type { PageContextInput } from "../../src/assistant/pageContext";

const board: PageContextInput = {
  route: { kind: "board", space: { kind: "team", teamSlug: "demo" }, boardId: "b1", edit: false },
  crumbs: [
    { label: "Demo Team", route: { kind: "root" } },
    { label: "Serve receive", route: { kind: "root" } },
  ],
  editing: false,
  personal: false,
  showcase: false,
  role: "player",
  isAdmin: false,
};

describe("pageContext", () => {
  test("says where the user is and what they may do", () => {
    expect(pageContext(board)).toBe(
      [
        "Page: A board's view",
        "Trail: Demo Team › Serve receive",
        "Path: /t/demo/board/b1",
        "User: a player in this team, so they view its boards and stats but cannot edit them",
      ].join("\n")
    );
  });

  test.each<[Partial<PageContextInput>, RegExp]>([
    [{ editing: true }, /^Page: The board editor/],
    [{ role: "coach", isAdmin: true }, /User: a coach of this team; also a global admin, who can do everything$/],
    [{ role: null, isAdmin: true }, /User: a global admin, not on this team, so they can still do everything here$/],
    [{ showcase: true, role: null }, /User: in the Inspiration showcase, .*only its curators edit it$/],
    [{ showcase: true, role: "coach" }, /User: a curator of the Inspiration showcase/],
    [{ personal: true, role: null }, /User: in their own Personal space/],
    [{ route: { kind: "set", teamSlug: "demo", gameId: "g", setId: "s" } }, /^Page: The stats tracker/],
    [
      { route: { kind: "stats", teamSlug: "demo", view: "report", gameIds: ["a", "b"] } },
      /^Page: A page for several games, showing the match report$/m,
    ],
  ])("%o", (change, expected) => {
    expect(pageContext({ ...board, ...change })).toMatch(expected);
  });
});
