import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";

import { GamePrint } from "../../src/print/GamePrint";
import type { Game } from "../../src/games/types";
import { GAME, ROSTER } from "../helpers/gameData";

const renderPrint = (game: Game = GAME) =>
  render(<GamePrint game={game} teamName="Eagles" roster={ROSTER} onBack={() => {}} />);

const articles = () => screen.queryAllByRole("article").map((a) => a.getAttribute("aria-label"));
const OVERVIEWS = ["Overview, Setter in I", "Overview, Setter in II"];
const ROTATIONS = ["Set 1, Setter in I", "Set 1, Setter in II"];
const BLANKS = Array<string>(4).fill("Blank rotation");
const overviewToggle = (roman: string) => `Print the overview with the setter in ${roman}`;

test.each([
  [[], true, [...OVERVIEWS, ...ROTATIONS]],
  [["Print the squad"], false, [...OVERVIEWS, ...ROTATIONS]],
  [[overviewToggle("I"), overviewToggle("II")], true, ROTATIONS],
  [["Print the squad", overviewToggle("I"), overviewToggle("II")], false, ROTATIONS],
  [
    [overviewToggle("I"), overviewToggle("IV")],
    true,
    ["Overview, Setter in II", "Overview, Setter in IV", ...ROTATIONS],
  ],
])("with %o pressed, the squad shows (%s) and the slips are %o", async (pressed, squad, printed) => {
  renderPrint();

  for (const name of pressed) await userEvent.click(screen.getByRole("button", { name }));

  expect(screen.queryByRole("heading", { name: "Squad" }) !== null).toBe(squad);
  expect(articles()).toEqual([...printed, ...BLANKS]);
});

test("prints as many blank slips as chosen", async () => {
  renderPrint();

  await userEvent.click(screen.getByRole("combobox", { name: "Blank slips to print" }));
  await userEvent.click(await screen.findByRole("option", { name: "No blank slips" }));

  expect(articles()).toEqual([...OVERVIEWS, ...ROTATIONS]);
});

test("prints each rotation's subs and notes once", () => {
  renderPrint();

  expect(screen.getByText("Serve short to their #8.")).toBeInTheDocument();
  expect(screen.getByText("Planned subs").nextElementSibling).toHaveTextContent("#11 Sara Lind ⇄ #17 Kim Roth");
});

test("leaves out a rotation with no version chosen", () => {
  renderPrint({ ...GAME, rotations: GAME.rotations.map((l) => ({ ...l, printShifts: [] })) });

  expect(articles()).toEqual([...OVERVIEWS, ...BLANKS]);
  expect(screen.getByText("No rotation has a version chosen to print.")).toBeInTheDocument();
});
