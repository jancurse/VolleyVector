import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";

import { POINT_REASONS } from "../../../src/stats/codes";
import { emptyData } from "../../../src/stats/store";
import { Tracker } from "../../../src/stats/tracker/Tracker";
import type { AppData } from "../../../src/stats/types";
import { TooltipProvider } from "../../../src/ui/Tooltip";

vi.mock("../../../src/supabase/client", async () => {
  const mod = await import("../../helpers/supabaseFake");

  return { supabase: mod.supabaseFake };
});

function renderTracker(initial: AppData = emptyData(["Mira", "Suki"])) {
  const onChange = vi.fn<(data: AppData) => void>();
  const onFinish = vi.fn<(finished: boolean) => Promise<boolean>>(async () => true);
  const onFocus = vi.fn<(focus: boolean) => void>();

  render(
    <TooltipProvider>
      <Tracker
        initial={initial}
        names={{ us: "Eagles", them: "Riverside" }}
        onFocus={onFocus}
        onChange={onChange}
        onNextSet={() => {}}
        onFinish={onFinish}
        header={<h1>Set 1</h1>}
      />
    </TooltipProvider>
  );

  return { onChange, onFinish, onFocus, last: () => onChange.mock.calls.at(-1)?.[0] };
}

const section = (name: string) => within(screen.getByRole("region", { name }));
const detailed = (): AppData => ({
  ...emptyData(["Mira", "Suki"]),
  meta: { ...emptyData().meta, detailed: true },
});

const scoreboard = () => screen.getByRole("region", { name: "Scoreboard" });
/** Load a video file, so the video has a time of its own that the arrow keys move. */
const loadVideo = async () => {
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = () => "blob:video";
      static revokeObjectURL = () => {};
    }
  );
  await userEvent.upload(
    screen.getByLabelText("Load local video"),
    new File(["video"], "set.mp4", { type: "video/mp4" })
  );
};

describe("Tracker", () => {
  afterEach(() => vi.unstubAllGlobals());

  test("records a stat by keyboard: player, skill, result, then zone", async () => {
    const { last } = renderTracker();

    await userEvent.keyboard("1s1");
    expect(screen.getByRole("region", { name: "Zone" })).toBeInTheDocument();

    await userEvent.keyboard("1");

    expect(last()?.events).toEqual([
      expect.objectContaining({ kind: "touch", player: "Mira", stat: "serve", result: "ace", zone: "1" }),
    ]);
    expect(screen.getByRole("region", { name: "Recorded stats" })).toHaveTextContent("Mira Serve Ace z1");
    expect(scoreboard()).toHaveTextContent("Eagles1");
  });

  test.each([
    { key: "+", side: "Eagles" },
    { key: "-", side: "Riverside" },
  ])("a manual point ($key) scores for $side, and undo takes it back", async ({ key }) => {
    const { last } = renderTracker();

    await userEvent.keyboard(key);
    expect(last()?.events).toHaveLength(1);

    await userEvent.click(screen.getByRole("button", { name: /Undo/ }));
    expect(last()?.events).toHaveLength(0);
  });

  test("clicking through the entry records the same stat as the keys", async () => {
    const { last } = renderTracker();

    await userEvent.click(screen.getByRole("button", { name: /New stat/ }));
    await userEvent.click(within(screen.getByRole("region", { name: "Player" })).getByRole("button", { name: /Suki/ }));
    await userEvent.click(
      within(screen.getByRole("region", { name: "Skill" })).getByRole("button", { name: /Attack/ })
    );
    await userEvent.click(within(screen.getByRole("region", { name: "Result" })).getByRole("button", { name: /Kill/ }));
    await userEvent.click(within(screen.getByRole("region", { name: "Zone" })).getByRole("button", { name: /Z5/ }));

    expect(last()?.events).toEqual([
      expect.objectContaining({ player: "Suki", stat: "attack", result: "kill", zone: "5" }),
    ]);
  });

  test("the players' Change button opens the list, where a player is added and dragged to a new number key", async () => {
    const { last } = renderTracker();

    await userEvent.click(section("Player").getByRole("button", { name: "Change" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Player name" }), "Ana, Bo{Enter}");
    expect(last()?.players).toEqual(["Mira", "Suki", "Ana", "Bo"]);

    const row = (name: string) => within(screen.getByRole("dialog")).getByText(name).closest("li")!;

    fireEvent.dragStart(row("Bo"), { dataTransfer: {} });
    fireEvent.dragOver(row("Mira"));
    fireEvent.drop(row("Mira"));
    expect(last()?.players).toEqual(["Bo", "Mira", "Suki", "Ana"]);

    await userEvent.click(screen.getByRole("button", { name: "Move Bo down" }));
    expect(last()?.players).toEqual(["Mira", "Bo", "Suki", "Ana"]);
  });

  test("a freeball is a kind of attack, and its zone is on the opponent's court", async () => {
    const { last } = renderTracker();

    await userEvent.keyboard("1a");
    expect(section("Kind").getAllByRole("button")).toHaveLength(2);

    await userEvent.click(section("Kind").getByRole("button", { name: "Freeball" }));
    await userEvent.click(section("Result").getByRole("button", { name: /Dig 2-3/ }));
    expect(screen.getByRole("region", { name: "Zone" })).toHaveTextContent("Their court, seen from ours");
    expect(section("Zone").getByRole("button", { name: /N\/A/ })).toBeInTheDocument();

    await userEvent.keyboard("5");

    expect(last()?.events).toEqual([expect.objectContaining({ stat: "freeball", result: "dig23", zone: "5" })]);
    expect(last()?.events[0]).not.toHaveProperty("type");
    expect(screen.getByRole("region", { name: "Recorded stats" })).toHaveTextContent("Mira Attack, freeball Dig 2-3");
  });

  test.each([
    { keys: "1t22", touch: { stat: "attack", type: "tip", result: "dig01", zone: "2" } },
    { keys: "1a1", touch: { stat: "attack", type: "hit", result: "kill" } },
    { keys: "1dc25", touch: { stat: "defense", type: "block_cover", result: "dig23", zone: "5" } },
  ])(
    "with detailed stats, $keys records $touch.stat as a $touch.type, and nothing of theirs",
    async ({ keys, touch }) => {
      const { last } = renderTracker(detailed());

      await userEvent.keyboard(keys);
      if (!touch.zone) await userEvent.keyboard("4");

      expect(last()?.events).toEqual([expect.objectContaining(touch)]);
    }
  );

  test("turning on detailed stats mid-entry changes what the entry offers and what the keys record", async () => {
    const { last } = renderTracker();

    await userEvent.keyboard("1a");
    await userEvent.click(screen.getByRole("button", { name: "Set actions" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Turn on detailed stats" }));
    expect(section("Result").getByRole("button", { name: /Dig 0-1/ })).toBeInTheDocument();

    await userEvent.keyboard("t24");
    expect(last()?.events[0]).toEqual(expect.objectContaining({ stat: "attack", type: "tip", result: "dig01" }));

    await userEvent.click(screen.getByRole("button", { name: "Set actions" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Turn off detailed stats" }));
    expect(JSON.parse(JSON.stringify(last()?.meta))).not.toHaveProperty("detailed");
  });

  test("an open row is moved in time by a tenth of a second, or by half a second with Alt, and saved at once", async () => {
    const { last } = renderTracker({
      ...emptyData(["Mira"]),
      events: [{ kind: "touch", id: 1, timestamp: 10, player: "Mira", stat: "serve", result: "ace", zone: "1" }],
    });

    await loadVideo();
    await userEvent.click(screen.getByRole("button", { name: "Edit set" }));
    // A click only jumps to the row. The pencil opens it.
    await userEvent.click(section("Recorded stats").getByRole("button", { name: /Mira Serve/ }));
    expect(screen.queryByRole("button", { name: "Later" })).not.toBeInTheDocument();
    await userEvent.click(section("Recorded stats").getByRole("button", { name: "Edit" }));
    await userEvent.click(screen.getByRole("button", { name: "Later" }));
    await userEvent.click(screen.getByRole("button", { name: "Later" }));
    await userEvent.click(screen.getByRole("button", { name: "Earlier" }));
    expect(last()?.events[0]?.timestamp).toBeCloseTo(10.1);

    await userEvent.keyboard("{Alt>}>{/Alt}<");
    expect(last()?.events[0]).toMatchObject({ result: "ace" });
    expect(last()?.events[0]?.timestamp).toBeCloseTo(10.5);

    // The video is moved on its own, and the row is then put where the video is.
    await userEvent.keyboard("{ArrowRight}");
    expect(last()?.events[0]?.timestamp).toBeCloseTo(10.5);
    await userEvent.click(screen.getByRole("button", { name: /Set to video time/ }));
    expect(last()?.events[0]?.timestamp).toBeCloseTo(12.5);
    await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}/");
    expect(last()?.events[0]?.timestamp).toBeCloseTo(17.5);
  });

  test("a set with stats opens locked: nothing changes it until Edit set, and Done locks it again", async () => {
    const set: AppData = {
      ...emptyData(["Mira"]),
      events: [{ kind: "touch", id: 1, timestamp: 10, player: "Mira", stat: "serve", result: "ace", zone: "1" }],
    };
    const { last, onFinish } = renderTracker(set);

    await userEvent.keyboard("1s11+");
    await userEvent.click(section("Player").getByRole("button", { name: /Mira/ }));
    expect(last()?.events).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /New stat/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Result" })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Stat entry" })).toHaveTextContent(
      "Locked, so nothing changes it by accident."
    );
    for (const name of ["Delete", "Change", "Undo"]) expect(screen.getByRole("button", { name })).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: "Edit set" }));
    expect(onFinish).toHaveBeenLastCalledWith(false);
    await userEvent.keyboard("+");
    expect(last()?.events).toHaveLength(2);

    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onFinish).toHaveBeenLastCalledWith(true);
    expect(await screen.findByRole("button", { name: "Edit set" })).toBeInTheDocument();
  });

  test("as panes, X and its button move the entry beside the video or under it, and the choice is remembered", async () => {
    localStorage.setItem(
      "volleyvector:tracker:layout",
      JSON.stringify({ arrangement: "beside", beside: { columns: 1 } })
    );
    render(
      <TooltipProvider>
        <Tracker
          initial={emptyData(["Mira"])}
          names={{ us: "Eagles", them: "Riverside" }}
          panes
          onChange={() => {}}
          onNextSet={() => {}}
          onFinish={async () => true}
          header={<h1>Set 1</h1>}
        />
      </TooltipProvider>
    );

    await userEvent.click(screen.getByRole("button", { name: "Put the entry under the video" }));
    expect(JSON.parse(localStorage.getItem("volleyvector:tracker:layout") ?? "{}")).toMatchObject({
      arrangement: "below",
    });

    await userEvent.keyboard("x");
    expect(screen.getByRole("button", { name: "Put the entry under the video" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Stat entry" })).toBeInTheDocument();
    localStorage.clear();
  });

  test("focus mode is switched by its button and by V, on a locked set too", async () => {
    const { onFocus } = renderTracker({
      ...emptyData(["Mira"]),
      events: [{ kind: "point", id: 1, timestamp: 1, winner: "us" }],
    });

    await userEvent.click(screen.getByRole("button", { name: "Focus mode" }));
    await userEvent.keyboard("v");
    expect(onFocus.mock.calls).toEqual([[true], [true]]);
  });

  test("marks are saved with the set, so a reload keeps them", async () => {
    const { last } = renderTracker();

    await userEvent.keyboard("{Tab}{Tab}");
    expect(last()?.draft?.contacts).toHaveLength(2);
    expect(last()?.events).toHaveLength(0);

    cleanup();
    renderTracker(last());
    expect(screen.getByRole("button", { name: /Next contact/ })).toBeInTheDocument();
    expect(section("Recorded stats").getAllByText("2 to describe")).not.toHaveLength(0);
  });

  test("marked contacts sit in the list and are described in any order: ↓ moves on, Delete drops one, saving opens the next", async () => {
    const { last } = renderTracker();
    const rows = () => section("Recorded stats").queryAllByRole("button", { name: /(Contact|Serve)\?/ });

    await userEvent.keyboard("{Tab}{Tab}{Tab}");
    expect(rows()).toHaveLength(3);
    expect(section("Recorded stats").getAllByText("3 to describe")).not.toHaveLength(0);

    await userEvent.keyboard("{Enter}");
    expect(await section("Stat entry").findByText("Marked contact · 3 left")).toBeInTheDocument();
    expect(rows()[0]).toHaveAttribute("aria-current", "true");

    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(rows()[1]).toHaveAttribute("aria-current", "true"));
    await userEvent.keyboard("{Delete}");
    await section("Stat entry").findByText("Marked contact · 2 left");
    await userEvent.keyboard("1s11");

    expect(last()?.events).toHaveLength(1);
    expect(await screen.findByRole("button", { name: /Next contact/ })).toBeInTheDocument();
    expect(rows()).toHaveLength(1);

    await userEvent.click(rows()[0]!);
    expect(rows()[0]).toHaveAttribute("aria-current", "true");
    expect(section("Stat entry").queryByText("Marked contact · 1 left")).not.toBeInTheDocument();
    await userEvent.dblClick(rows()[0]!);
    await section("Stat entry").findByText("Marked contact · 1 left");
    await userEvent.keyboard("2r11");

    expect(last()?.events).toHaveLength(2);
    expect(last()).not.toHaveProperty("draft");
  });

  test("a stat started with the video on a marked contact describes that contact, and leaves no twin beside it", async () => {
    const { last } = renderTracker();

    await userEvent.keyboard("{Tab}1s11");

    expect(last()?.events).toHaveLength(1);
    expect(last()).not.toHaveProperty("draft");
  });

  test("with a contact open, Tab adds one at the video's time and opens it, and Esc leaves both to describe", async () => {
    const { last } = renderTracker();

    await userEvent.keyboard("{Tab}{Enter}");
    await section("Stat entry").findByText("Marked contact · 1 left");
    await userEvent.keyboard("{Tab}");
    await section("Stat entry").findByText("Marked contact · 2 left");

    await userEvent.keyboard("{Escape}");
    expect(await screen.findByRole("button", { name: /Next contact/ })).toBeInTheDocument();
    expect(last()?.draft?.contacts).toHaveLength(2);
    expect(last()?.events).toHaveLength(0);

    await userEvent.click(screen.getByRole("button", { name: "New stat" }));
    expect(await section("Stat entry").findByText(/New stat/)).toBeInTheDocument();
  });

  test("↓ and ↑ go through every row, and a recorded one opens to be changed", async () => {
    const { last } = renderTracker();

    await userEvent.keyboard("1s11{Tab}{Enter}");
    await section("Stat entry").findByText("Marked contact · 1 left");

    await userEvent.keyboard("{ArrowUp}");
    expect(await section("Stat entry").findByText("Editing")).toBeInTheDocument();
    await userEvent.click(section("Result").getByRole("button", { name: /Out/ }));
    await userEvent.keyboard("{ArrowDown}");

    await section("Stat entry").findByText("Marked contact · 1 left");
    expect(last()?.events).toEqual([expect.objectContaining({ stat: "serve", result: "out" })]);
  });

  test("a model's contact opens with its skill suggested, the opponent's as their touch, and its time can be moved", async () => {
    const { last } = renderTracker({
      ...detailed(),
      draft: {
        rallies: [{ start: 30, end: 40, serving: "them" }],
        contacts: [
          { id: 1, time: 1, side: "them", skill: "serve", model: true },
          { id: 2, time: 2, side: "us", skill: "receive", model: true },
        ],
      },
    });

    await userEvent.keyboard("{Enter}");
    await userEvent.click(section("Opponent’s touch").getByRole("button", { name: "Later" }));
    await userEvent.click(section("Opponent’s touch").getByRole("button", { name: /Save their serve/ }));
    expect(await section("Skill").findByRole("button", { name: /Receive/, pressed: true })).toBeInTheDocument();

    await userEvent.click(section("Stat entry").getByRole("button", { name: "Later" }));
    await userEvent.keyboard("111");
    expect(last()?.events).toEqual([
      expect.objectContaining({ kind: "opponent", stat: "serve" }),
      expect.objectContaining({ kind: "touch", stat: "receive" }),
    ]);
    expect(last()?.events.map((e) => e.timestamp)).toEqual([expect.closeTo(1.1), expect.closeTo(2.1)]);
    expect(last()?.draft?.contacts).toEqual([]);
  });

  test("with detailed stats, two of their serves are an ace", async () => {
    renderTracker(detailed());

    await userEvent.keyboard("oso{Enter}");
    expect(scoreboard()).toHaveTextContent("Riverside1");
    expect(section("Recorded stats").getAllByLabelText("Their serve")).toHaveLength(2);
  });

  test("a set without detailed stats records none of the opponent's touches", async () => {
    const { last } = renderTracker();

    await userEvent.keyboard("o");
    expect(screen.queryByRole("region", { name: "Opponent’s touch" })).not.toBeInTheDocument();
    expect(last()?.events).toHaveLength(0);
  });

  test("a point entered by hand is its rally's End row, which shows its reason and deletes it", async () => {
    const { last } = renderTracker();

    await userEvent.keyboard("+1");

    const log = section("Recorded stats");

    expect(log.getByRole("button", { name: /End Won · 1–0/ })).toHaveTextContent(POINT_REASONS.us[0]!.label);
    expect(log.queryByText(/Point us/)).not.toBeInTheDocument();

    await userEvent.click(log.getByRole("button", { name: "Delete" }));
    expect(last()?.events).toEqual([]);
  });

  test("a rally decided by who served next asks why on its End row, and the answer records the point", async () => {
    const { last } = renderTracker({
      ...emptyData(["Mira"]),
      events: [
        { kind: "touch", id: 1, timestamp: 1, player: "Mira", stat: "receive", result: "dig23", zone: "1" },
        { kind: "touch", id: 2, timestamp: 20, player: "Mira", stat: "serve", result: "dig23", zone: "1" },
      ],
    });

    expect(screen.queryByRole("combobox", { name: "Why the rally ended" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Edit set" }));
    expect(section("Recorded stats").getByText("from who served next")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("combobox", { name: "Why the rally ended" }));
    await userEvent.click(await screen.findByRole("option", { name: POINT_REASONS.us[0]!.label }));

    expect(last()?.events).toContainEqual(
      expect.objectContaining({ kind: "point", winner: "us", reason: POINT_REASONS.us[0]!.id })
    );
    expect(screen.queryByRole("combobox", { name: "Why the rally ended" })).not.toBeInTheDocument();
  });

  test("a picked row is opened by Enter and removed by Delete, and ↓ picks the next without opening it", async () => {
    const { last } = renderTracker();
    const rows = () => section("Recorded stats").getAllByRole("button", { name: /Mira Serve/ });

    await userEvent.keyboard("1s111s11");
    await userEvent.click(rows()[0]!);
    await userEvent.keyboard("{ArrowDown}");
    expect(rows()[1]).toHaveAttribute("aria-current", "true");
    expect(section("Stat entry").queryByText("Editing")).not.toBeInTheDocument();

    await userEvent.keyboard("{Enter}");
    expect(await section("Stat entry").findByText("Editing")).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    await userEvent.click(rows()[0]!);
    await userEvent.keyboard("{Delete}");
    expect(last()?.events).toHaveLength(1);

    await userEvent.keyboard("{Tab}");
    await userEvent.click(section("Recorded stats").getByRole("button", { name: /Serve\?/ }));
    await userEvent.keyboard("{Delete}");
    expect(last()).not.toHaveProperty("draft");
  });

  test("a new entry leaves a picked row alone: moving its time and Delete do not touch that row", async () => {
    const { last } = renderTracker(detailed());

    await userEvent.keyboard("1s11");
    await userEvent.click(section("Recorded stats").getByRole("button", { name: /Mira Serve/ }));
    await userEvent.keyboard("o>{Delete}");

    expect(last()?.events).toEqual([expect.objectContaining({ stat: "serve", timestamp: 0 })]);
    expect(screen.getByRole("region", { name: "Opponent’s touch" })).toBeInTheDocument();
  });

  test("with detailed stats, the first mark of a rally they serve opens as their serve, and O switches sides", async () => {
    const data = detailed();
    const { last } = renderTracker({ ...data, meta: { ...data.meta, firstServe: "them" } });

    await userEvent.keyboard("{Tab}{Enter}");
    expect(await screen.findByRole("region", { name: "Opponent’s touch" })).toBeInTheDocument();

    await userEvent.keyboard("o");
    expect(screen.queryByRole("region", { name: "Opponent’s touch" })).not.toBeInTheDocument();
    await userEvent.keyboard("o{Enter}");

    expect(last()?.events).toEqual([expect.objectContaining({ kind: "opponent", stat: "serve" })]);
    expect(last()).not.toHaveProperty("draft");
  });

  test("the first mark of a rally we serve opens as a serve by the player in position 1 of that rally", async () => {
    const lineup = ["Ada", "Bea", "Cy", "Dot", "Eve", "Flo"];
    const data = emptyData(lineup);

    renderTracker({
      ...data,
      meta: { ...data.meta, firstServe: "them", lineup },
      // We win the rally they served, so we rotate and the next player serves.
      events: [
        { kind: "touch", id: 1, timestamp: 0, player: "Ada", stat: "receive", result: "dig23", zone: "1" },
        { kind: "touch", id: 2, timestamp: 0, player: "Bea", stat: "attack", result: "kill", zone: "1" },
      ],
    });

    await userEvent.click(screen.getByRole("button", { name: "Edit set" }));
    await userEvent.keyboard("{Tab}{Enter}");

    expect(await section("Skill").findByRole("button", { name: /Serve/, pressed: true })).toBeInTheDocument();
    expect(section("Player").getByRole("button", { name: /Bea/, pressed: true })).toBeInTheDocument();
  });

  test("a stat, a mark and their serve take the video's exact time", async () => {
    const { last } = renderTracker(detailed());

    await loadVideo();
    // Two seconds into the video.
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("1s11{Tab}o{Enter}");

    expect(last()?.events.map((e) => e.timestamp)).toEqual([2, 2]);
    expect(last()?.draft?.contacts.map((c) => c.time)).toEqual([2]);
  });

  test("a key pressed during play starts a stat of its own beside a mark, and paused on the mark describes it", async () => {
    const { last } = renderTracker();

    await loadVideo();
    await userEvent.keyboard("{Tab}");
    fireEvent.play(screen.getByRole("region", { name: "Video" }).querySelector("video")!);
    await userEvent.keyboard("1s11");
    expect(last()?.events).toHaveLength(1);
    expect(last()?.draft?.contacts).toHaveLength(1);

    fireEvent.pause(screen.getByRole("region", { name: "Video" }).querySelector("video")!);
    await userEvent.keyboard("2s11");
    expect(last()?.events).toHaveLength(2);
    expect(last()).not.toHaveProperty("draft");
  });

  test("moving on from a new stat left half entered keeps it as a contact to describe", async () => {
    const { last } = renderTracker();

    await loadVideo();
    await userEvent.keyboard("1s11{ArrowRight}2{ArrowUp}");

    expect(await section("Stat entry").findByText("Editing")).toBeInTheDocument();
    expect(last()?.draft?.contacts).toEqual([{ id: 1, time: 2 }]);
  });

  test("a serve row names who serves, and the rally's header names them only while no serve is recorded", () => {
    const data = detailed();

    renderTracker({
      ...data,
      events: [{ kind: "opponent", id: 1, timestamp: 1, stat: "serve" }],
      draft: { rallies: [{ start: 30, end: 35, serving: "us" }], contacts: [] },
    });

    const log = section("Recorded stats");

    expect(log.getByLabelText("Their serve").parentElement).toHaveTextContent("Riverside");
    expect(log.getAllByLabelText("Serves")).toHaveLength(1);
    expect(log.getByLabelText("Serves").parentElement).toHaveTextContent("Eagles");
  });

  describe("Draft with AI", () => {
    const touchDraft = {
      format: 1,
      variant: "release",
      release: "0.9.0",
      players: [{ id: "p", number: null, role: "libero", photo: "data:image/jpeg;base64,/9j/4AAQ" }],
      rallies: [
        {
          start: 1,
          end: 7,
          serving: "them",
          contacts: [
            { time: 1, side: "them", skill: "serve" },
            { time: 5, side: "us", skill: "block", player: "p", basis: "review", zone: 0 },
            { time: 5.5, side: "us", skill: "defense", player: "p", basis: "video" },
          ],
          ending: { result: "error" },
        },
      ],
    };
    const importDraft = async () => {
      await userEvent.click(screen.getByRole("button", { name: "Draft with AI" }));
      await userEvent.upload(
        await screen.findByLabelText("Import touch draft…"),
        new File([JSON.stringify(touchDraft)], "draft.json", { type: "application/json" })
      );
      await screen.findByRole("region", { name: "Who is who" });
    };
    const name = () => screen.getByRole("combobox", { name: "Name of Player 1" });
    const pickName = async (option: string) => {
      await userEvent.click(name());
      await userEvent.click(await screen.findByRole("option", { name: option }));
    };

    test("an import leaves the setup alone, fills in a recognised player, and corrects one contact", async () => {
      const initial = emptyData(["Player A", "Player B"]);

      initial.meta.libero = "Player A";
      const { last } = renderTracker(initial);

      await importDraft();
      expect(screen.getByText(/made with version 0\.9\.0 of the skill/)).toBeInTheDocument();
      expect(name()).toHaveTextContent("Player A");
      expect(last()?.players).toEqual(initial.players);
      expect(last()?.meta).toEqual(initial.meta);
      expect(last()?.events).toEqual([]);

      await userEvent.click(screen.getByRole("button", { name: /Go to touches/ }));
      await userEvent.click(await screen.findByRole("button", { name: /Save their serve/ }));
      expect(await section("Stat entry").findByText(/Player A · Block/)).toBeInTheDocument();
      await userEvent.click(section("Stat entry").getByRole("button", { name: /Player B/ }));
      expect(last()?.draft?.contacts[0].override).toBe("Player B");
      await userEvent.keyboard("{ArrowDown}");
      expect(await section("Stat entry").findByText(/Player A · Defense/)).toBeInTheDocument();
      expect(section("Stat entry").getByText(/Possible ending · Error/)).toBeInTheDocument();

      // The corrected touch no longer counts as the player's, and keeps its name when the player's changes.
      await userEvent.click(screen.getByRole("button", { name: "Who is who" }));
      expect(screen.getByText(/1 touch$/)).toBeInTheDocument();
      await pickName("Choose name");
      await userEvent.click(screen.getByRole("button", { name: /Go to touches/ }));
      expect(await section("Stat entry").findByText(/_ · Defense/)).toBeInTheDocument();
      await userEvent.keyboard("{ArrowUp}");
      expect(await section("Stat entry").findByText(/Player B · Block/)).toBeInTheDocument();
      expect(last()?.events).toMatchObject([{ kind: "opponent" }]);

      await userEvent.keyboard("2");
      expect(last()?.events).toContainEqual(expect.objectContaining({ stat: "block", result: "touch", zone: "0" }));
    });

    test("a picture jumps through the player's touches, and the touches are then taken up from the first", async () => {
      renderTracker();
      await loadVideo();
      await importDraft();

      const video = document.querySelector("video")!;

      for (const time of [5, 5.5, 5]) {
        await userEvent.click(screen.getByRole("button", { name: "Show Player 1’s next touch" }));
        expect(video.currentTime).toBe(time);
      }

      await userEvent.keyboard("{Enter}");
      expect(await screen.findByRole("button", { name: /Save their serve/ })).toBeInTheDocument();
      expect(video.currentTime).toBe(1);
    });

    test("a name counts for all of a player's touches, can be changed from a touch, and is undone", async () => {
      renderTracker(emptyData(["Player A", "Player B"]));
      await importDraft();
      expect(name()).toHaveTextContent("Choose name");

      await userEvent.click(screen.getByRole("button", { name: /Go to touches/ }));
      await userEvent.click(await screen.findByRole("button", { name: /Save their serve/ }));
      expect(await section("Stat entry").findByText(/Player 1 · Check player/)).toBeInTheDocument();

      await userEvent.click(screen.getByRole("button", { name: "Who is who" }));
      await pickName("Player B");
      await userEvent.keyboard("{Enter}");
      expect(await section("Stat entry").findByText(/Player B · Block/)).toBeInTheDocument();
      expect(section("Stat entry").queryByText(/Player 1/)).not.toBeInTheDocument();
      await userEvent.keyboard("{ArrowDown}");
      expect(await section("Stat entry").findByText(/Player B · Defense/)).toBeInTheDocument();

      await userEvent.click(screen.getByRole("button", { name: "Who is who" }));
      await userEvent.click(screen.getByRole("button", { name: /Undo/ }));
      expect(name()).toHaveTextContent("Choose name");
      await userEvent.keyboard("{Escape}");
      expect(screen.queryByRole("region", { name: "Who is who" })).not.toBeInTheDocument();
    });

    test("while players are named, stray keys change nothing and a wrong file says so", async () => {
      const { last } = renderTracker(emptyData(["Eva", "Sam", "Nina"]));

      await userEvent.click(screen.getByRole("button", { name: "Draft with AI" }));
      await userEvent.upload(
        await screen.findByLabelText("Import touch draft…"),
        new File(["not json"], "draft.json", { type: "application/json" })
      );
      expect(await screen.findByRole("alert")).toHaveTextContent("This file isn’t a draft");
      await userEvent.click(screen.getByRole("button", { name: "Close" }));
      await importDraft();
      await pickName("Eva");

      const before = last();

      await userEvent.keyboard("1s+n{Tab}");
      expect(name()).toHaveTextContent("Eva");
      expect(last()).toBe(before);

      // Reached by Tab, a picker keeps Enter.
      act(() => name().focus());
      await userEvent.keyboard("{Enter}");
      expect(await screen.findByRole("option", { name: "Choose name" })).toBeInTheDocument();
    });

    test.each([
      { names: true, rotation: true },
      { names: true, rotation: false },
      { names: false, rotation: true },
      { names: false, rotation: false },
    ])("the copied prompt holds what is ticked: names $names, rotation $rotation", async ({ names, rotation }) => {
      const initial = emptyData([..."ABCDEF"].map((c) => `Player ${c}`));

      initial.meta.lineup = initial.players;
      initial.meta.ourHalf = "near";
      renderTracker(initial);
      await loadVideo();
      document.querySelector("video")!.currentTime = 2;

      const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();

      await userEvent.click(screen.getByRole("button", { name: "Draft with AI" }));
      const dialog = within(await screen.findByRole("dialog"));

      if (!names) await userEvent.click(dialog.getByRole("checkbox", { name: "Include player names" }));
      if (!rotation) await userEvent.click(dialog.getByRole("checkbox", { name: "Include the starting rotation" }));
      await userEvent.click(dialog.getByRole("button", { name: "Set starts at: use the video’s time" }));
      await userEvent.type(dialog.getByLabelText("Clip starts at"), "0:30");
      await userEvent.click(dialog.getByRole("button", { name: "Copy prompt" }));

      const prompt = writeText.mock.calls[0]![0];

      expect(prompt.includes("Player A")).toBe(names);
      expect(prompt.includes("startingSlotsItoVI")).toBe(rotation);
      expect(prompt).toContain('"from":2,"to":"end","offset":30');
      writeText.mockRestore();
    });

    test("removing a rally whose contact is open closes that entry and goes on to the next contact", async () => {
      const serveAt = (id: number, time: number) =>
        ({ id, time, side: "us", skill: "serve", model: true, player: "p", basis: "rotation" }) as const;
      const { last } = renderTracker({
        ...emptyData(["Player A", "Player B"]),
        draft: {
          astra: { format: 1, players: [{ id: "p", number: null }] },
          rallies: [10, 40].map((start) => ({ start, end: start + 2, serving: "us" })),
          contacts: [serveAt(1, 10), serveAt(2, 40)],
        },
      });

      await userEvent.click(screen.getByRole("button", { name: /Next contact/ }));
      expect(
        await section("Stat entry").findByText(/2 left · Player 1 · Server from the rotation/)
      ).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Remove rally 1" }));
      expect(await section("Stat entry").findByText(/1 left · Player 1/)).toBeInTheDocument();
      expect(last()?.draft?.contacts).toEqual([serveAt(2, 40)]);
      expect(last()?.events).toEqual([]);
    });

    test("offers both prompts with a team half and valid times, without a video link or key", async () => {
      renderTracker();
      await userEvent.click(screen.getByRole("button", { name: "Draft with AI" }));
      const dialog = within(await screen.findByRole("dialog"));

      expect(dialog.queryByLabelText(/API key/i)).not.toBeInTheDocument();
      const short = dialog.getByRole("button", { name: "Copy prompt" });
      const full = dialog.getByRole("button", { name: "Copy full prompt" });

      expect(short).toBeDisabled();
      expect(full).toBeDisabled();
      await userEvent.click(dialog.getByRole("button", { name: "Near the camera" }));
      expect(short).toBeEnabled();
      expect(full).toBeEnabled();
      await userEvent.type(dialog.getByLabelText("Set starts at"), "02:00");
      await userEvent.type(dialog.getByLabelText("Set ends at"), "01:00");
      expect(short).toBeDisabled();
      expect(full).toBeDisabled();
    });
  });
});
