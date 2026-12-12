import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, test, vi } from "vitest";

import { GamePage } from "../../src/games/GamePage";
import type { Game } from "../../src/games/types";
import type { GameTab } from "../../src/routing/route";
import type { StatsTab } from "../../src/stats/StatsPage";
import { emptyData } from "../../src/stats/store";
import type { MatchEvent } from "../../src/stats/types";
import { GAME, ROSTER } from "../helpers/gameData";

vi.mock("../../src/supabase/client", async () => {
  const mod = await import("../helpers/supabaseFake");

  return { supabase: mod.supabaseFake };
});

// Opens on the rotations tab, where most of these tests work; the tabs switch as in the app.
function Page(props: Omit<Parameters<typeof GamePage>[0], "tab" | "onTab">) {
  const [tab, setTab] = useState<GameTab | StatsTab>("rotations");

  return <GamePage {...props} tab={tab} onTab={setTab} />;
}

function renderPage(canEdit: boolean, game: Game = GAME, shared?: Parameters<typeof GamePage>[0]["shared"]) {
  const onSave = vi.fn((_: Game) => Promise.resolve({ error: null }));

  render(
    <Page
      game={game}
      teamName="Eagles"
      roster={ROSTER}
      canEdit={canEdit}
      onSave={onSave}
      onRenameInSets={() => Promise.resolve(undefined)}
      onAddPlayers={() => Promise.resolve({ error: null, added: [] })}
      onDelete={() => {}}
      onPrint={() => {}}
      sets={[]}
      localSets={new Map()}
      setsError={null}
      onReloadSets={() => {}}
      setsLoading={false}
      onOpenSet={() => {}}
      onNewSet={() => Promise.resolve()}
      onDeleteSet={() => {}}
      onImportSets={() => {}}
      onScoreSet={() => Promise.resolve(null)}
      shared={shared}
    />
  );

  return onSave;
}

const lastSaved = (onSave: ReturnType<typeof renderPage>): Game => onSave.mock.calls.at(-1)![0];
const rotation = () => screen.getByRole("region", { name: "Set 1" });

describe("GamePage as a coach", () => {
  test("a new rotation starts as a 5-1 with the setter in I and saves itself", async () => {
    const onSave = renderPage(true, { ...GAME, opponent: "", rotations: [] });

    await userEvent.click(screen.getByRole("button", { name: "Add rotation" }));

    const region = screen.getByRole("region", { name: "Rotation 1" });

    expect(within(region).getByRole("button", { name: "Position I: #1 Lena Vogt" })).toBeInTheDocument();
    expect(within(region).getByRole("button", { name: "Libero: #2 Tess Moor" })).toBeInTheDocument();
    await waitFor(() => expect(lastSaved(onSave).rotations[0].positions[0]).toBe("p-s"));
  });

  test.each([
    ["Rotate forward (II → I)", "#4 Mia Kraus", "Setter in VI"],
    ["Rotate back (I → II)", "#15 Ida Berg", "Setter in II"],
  ])("%s on the slip moves everyone one position, keeping the print versions", async (button, inOne, label) => {
    renderPage(true);

    await userEvent.click(within(rotation()).getByRole("button", { name: button }));

    expect(within(rotation()).getByRole("button", { name: `Position I: ${inOne}` })).toBeInTheDocument();
    expect(within(rotation()).getByRole("article", { name: `Set 1, ${label}` })).toBeInTheDocument();
    expect(
      within(rotation())
        .getAllByRole("button", { name: /^Print/, pressed: true })
        .map((b) => b.textContent)
    ).toEqual(["Setter in I", "Setter in II"]);
  });

  test("a position's picker suggests the 5-1 role first, and picking a placed player swaps them", async () => {
    const onSave = renderPage(true);

    await userEvent.click(screen.getByRole("button", { name: "Position III: #5 Jana Weiss" }));

    const picker = screen.getByRole("dialog", { name: "Position III" });

    expect(
      within(picker)
        .getAllByRole("button", { pressed: false })
        .map((b) => b.textContent)
    ).toEqual([expect.stringContaining("Ida Berg")]);
    expect(within(picker).queryByText("Mia Kraus")).not.toBeInTheDocument();

    await userEvent.click(within(picker).getByRole("button", { name: "Show everyone else (5)" }));
    expect(within(picker).getByText("Mia Kraus")).toBeInTheDocument();

    await userEvent.click(within(picker).getByRole("button", { name: /Ida Berg/ }));

    expect(screen.getByRole("button", { name: "Position III: #15 Ida Berg" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Position VI: #5 Jana Weiss" })).toBeInTheDocument();
    await waitFor(() => expect(lastSaved(onSave).rotations[0].positions[2]).toBe("p-mb2"));
  });

  test("Leave empty clears a position", async () => {
    const onSave = renderPage(true);

    await userEvent.click(screen.getByRole("button", { name: "Position I: #1 Lena Vogt" }));
    await userEvent.click(screen.getByRole("button", { name: "Leave empty" }));

    expect(screen.getByRole("button", { name: "Position I: empty" })).toBeInTheDocument();
    await waitFor(() => expect(lastSaved(onSave).rotations[0].positions[0]).toBeNull());
  });

  test("the libero picker offers only players off court", async () => {
    const onSave = renderPage(true);

    await userEvent.click(screen.getByRole("button", { name: "Libero: #2 Tess Moor" }));

    const picker = screen.getByRole("dialog", { name: "Libero" });

    await userEvent.click(within(picker).getByRole("button", { name: "Show everyone else (1)" }));
    await userEvent.click(within(picker).getByRole("button", { name: /Kim Roth/ }));

    expect(screen.getByRole("button", { name: "Libero: #17 Kim Roth" })).toBeInTheDocument();
    await waitFor(() => expect(lastSaved(onSave).rotations[0].libero).toBe("p-sub"));
  });

  test("with 5-1 suggestions off, a position's picker lists everyone at once", async () => {
    renderPage(true);

    await userEvent.click(screen.getByRole("button", { name: "5-1 suggestions" }));
    await userEvent.click(screen.getByRole("button", { name: "Position III: #5 Jana Weiss" }));

    const picker = screen.getByRole("dialog", { name: "Position III" });

    expect(within(picker).getAllByRole("button", { pressed: false })).toHaveLength(6);
    expect(within(picker).queryByRole("button", { name: /Show everyone else/ })).not.toBeInTheDocument();
  });

  test("a planned sub can only be picked from players not yet in the rotation", async () => {
    const onSave = renderPage(true);

    expect(within(rotation()).queryByText("#4 Mia Kraus")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add planned sub" }));
    await userEvent.click(
      within(screen.getByRole("dialog", { name: "Who comes off?" })).getByRole("button", { name: /Mia Kraus/ })
    );
    await userEvent.click(screen.getByRole("button", { name: "Add a sub for #4 Mia Kraus" }));

    const picker = screen.getByRole("dialog", { name: "Sub for #4 Mia Kraus" });

    expect(
      within(picker)
        .getAllByRole("button", { pressed: false })
        .map((b) => b.textContent)
    ).toEqual([expect.stringContaining("Kim Roth")]);

    await userEvent.click(within(picker).getByRole("button", { name: /Kim Roth/ }));
    await waitFor(() => expect(lastSaved(onSave).rotations[0].alternates["p-oh1"]).toEqual(["p-sub"]));
  });

  test("dropping a player from the squad clears them from the rotation", async () => {
    const onSave = renderPage(true);

    await userEvent.click(screen.getByRole("tab", { name: "Overview" }));
    await userEvent.click(screen.getByRole("button", { name: "Pick squad" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "#1 Lena Vogt" }));
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    await userEvent.click(screen.getByRole("tab", { name: "Rotations" }));

    expect(screen.getByRole("button", { name: "Position I: empty" })).toBeInTheDocument();
    await waitFor(() => expect(lastSaved(onSave).squad).not.toContain("p-s"));
  });

  test.each([
    ["23", "saves it for this game only", { "p-sub": { number: 23 } }],
    ["4", "flags a number another squad player wears", { "p-sub": { number: 4 } }],
  ])("a one-game number %s %s", async (number, _, overrides) => {
    const onSave = renderPage(true);

    await userEvent.click(screen.getByRole("tab", { name: "Overview" }));
    await userEvent.click(screen.getByRole("button", { name: "Pick squad" }));
    await userEvent.click(screen.getByRole("button", { name: "Adjust #17 for this game" }));
    await userEvent.clear(screen.getByRole("textbox", { name: "Number" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Number" }), number);

    await waitFor(() => expect(lastSaved(onSave).overrides).toEqual(overrides));
    expect(screen.queryByText("Also worn by #4 Mia Kraus") !== null).toBe(number === "4");
  });

  test("Share… turns the game's link on, shows it, and turns it off again", async () => {
    renderPage(true);

    await userEvent.click(screen.getByRole("button", { name: "Game actions" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Share…" }));
    await userEvent.click(await screen.findByRole("button", { name: "Turn on sharing" }));

    expect(await screen.findByRole("textbox", { name: "Share link" })).toHaveValue(
      `${window.location.origin}/#/game/game-token`
    );

    await userEvent.click(screen.getByRole("button", { name: "Stop sharing" }));

    expect(await screen.findByRole("button", { name: "Turn on sharing" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Share link" })).not.toBeInTheDocument();
  });

  test("the details show as text until Edit details opens them, and save from the form", async () => {
    const onSave = renderPage(true);

    await userEvent.click(screen.getByRole("tab", { name: "Overview" }));
    expect(screen.getByText("Riverside")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Opponent" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Edit details" }));
    await userEvent.clear(screen.getByRole("textbox", { name: "Opponent" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Opponent" }), "Harbour");
    await waitFor(() => expect(lastSaved(onSave).opponent).toBe("Harbour"));

    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByText("Harbour")).toBeInTheDocument();
  });

  test("a game with no details opens them in the form", async () => {
    renderPage(true, { ...GAME, date: null, opponent: "", notes: "" });

    await userEvent.click(screen.getByRole("tab", { name: "Overview" }));

    expect(screen.getByRole("textbox", { name: "Opponent" })).toBeInTheDocument();
  });

  test("toggling a print version saves it", async () => {
    const onSave = renderPage(true);

    await userEvent.click(screen.getByRole("button", { name: "Print Setter in III" }));

    await waitFor(() => expect(lastSaved(onSave).rotations[0].printShifts).toEqual([0, 1, 2]));
  });
});

test("the overview places every squad player at their position by short name, outsides in both zones", () => {
  renderPage(false);

  const overview = screen.getByRole("article", { name: "Overview, Setter in I" });

  expect(within(overview).getAllByText("Kim")).toHaveLength(2);
  expect(within(overview).getAllByText("Lena Vogt")).toHaveLength(1);
  expect(within(overview).getByText("Tess Moor")).toBeInTheDocument();
});

test("a viewer reads each rotation as its slip and may rotate it, without editing", async () => {
  renderPage(false);

  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Position/ })).not.toBeInTheDocument();
  expect(screen.getByText("Serve short to their #8.")).toBeInTheDocument();

  await userEvent.click(within(rotation()).getByRole("button", { name: "Rotate back (I → II)" }));

  expect(within(rotation()).getByRole("article", { name: "Set 1, Setter in II" })).toBeInTheDocument();
});

test("the highlights keep their filters across the game's other tabs, and ignore keys while hidden", async () => {
  const touch = (id: number, player: string): MatchEvent => ({
    kind: "touch",
    id,
    timestamp: id,
    player,
    stat: "attack",
    result: "kill",
    zone: "4",
  });

  renderPage(false, GAME, [
    { id: "set-1", data: { ...emptyData(), events: [touch(1, "Mia Kraus"), touch(9, "Ida Berg")] } },
  ]);
  await userEvent.click(screen.getByRole("tab", { name: "Highlights" }));
  await userEvent.click(await screen.findByRole("button", { name: "Players" }));
  await userEvent.click(screen.getByRole("button", { name: "Player Mia Kraus" }));
  await userEvent.keyboard("{Escape}");
  await userEvent.click(screen.getByRole("tab", { name: "Overview" }));
  await userEvent.keyboard("l");
  await userEvent.click(screen.getByRole("tab", { name: "Highlights" }));

  expect(screen.getByRole("button", { name: "Players Mia Kraus" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Loop the clip" })).toHaveAttribute("aria-pressed", "false");
});
