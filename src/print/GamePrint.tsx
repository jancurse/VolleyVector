import { useState } from "react";
import type { JSX } from "react";

import { formatGameDate, playerLabel } from "../games/format";
import { playerMap, ROMAN, sortShifts, sortSquad } from "../games/rotation";
import { OverviewSlip } from "../games/OverviewSlip";
import { PositionChip } from "../games/PositionChip";
import { RotationSlip } from "../games/RotationSlip";
import type { Game, RosterPlayer } from "../games/types";
import { Select } from "../ui/Select";
import { Toggle } from "../ui/Toggle";
import { ToggleGroup } from "../ui/ToggleGroup";
import { FIELD_LABEL, cx } from "../ui/styles";
import { PrintView } from "./PrintView";

// The squad and the overview are optional and sit above the rotations: side by side with one overview, the
// squad in two columns over the overviews with more. A rotation with no version chosen to print is left out.
// A rotation's subs and notes take the room its slips leave in their last row, or a row of their own under a
// full one. The blank slips close the sheet, for rotations filled in by hand.
type GamePrintProps = {
  game: Game;
  teamName: string;
  roster: readonly RosterPlayer[];
  onBack: () => void;
};

const BLANKS_PER_ROW = 4;

const OVERVIEW_ITEMS = ROMAN.map((roman, shift) => ({
  value: String(shift),
  label: roman,
  ariaLabel: `Print the overview with the setter in ${roman}`,
}));

const BLANK_OPTIONS = Array.from({ length: 2 * BLANKS_PER_ROW + 1 }, (_, n) => ({
  value: String(n),
  label: n === 0 ? "No blank slips" : n === 1 ? "1 blank slip" : `${n} blank slips`,
}));

export function GamePrint({ game, teamName, roster, onBack }: GamePrintProps): JSX.Element {
  const [withSquad, setWithSquad] = useState(true);
  const [overviews, setOverviews] = useState(["0", "1"]);
  const [blanks, setBlanks] = useState(BLANKS_PER_ROW);
  const players = playerMap(roster, game.overrides);
  const label = (id: string) => playerLabel(players.get(id));
  const rotations = game.rotations.filter((l) => l.printShifts.length > 0);
  const squad = sortSquad(game.squad.flatMap((id) => players.get(id) ?? []));
  const stacked = overviews.length > 1;
  const half = Math.ceil(squad.length / 2);

  return (
    <PrintView
      title={`${game.name || "Untitled game"} — rotation slips`}
      onBack={onBack}
      options={
        <>
          <Toggle ariaLabel="Print the squad" pressed={withSquad} onPressedChange={setWithSquad}>
            Squad
          </Toggle>
          <span className={FIELD_LABEL}>Overview, setter in</span>
          <ToggleGroup
            multiple
            ariaLabel="Overviews to print"
            items={OVERVIEW_ITEMS}
            value={overviews}
            onValueChange={setOverviews}
          />
          <Select
            variant="quiet"
            ariaLabel="Blank slips to print"
            options={BLANK_OPTIONS}
            value={String(blanks)}
            onValueChange={(value) => setBlanks(Number(value))}
          />
        </>
      }
    >
      <div className="print-slips flex flex-col gap-4">
        <header className="flex items-end justify-between gap-4 border-b-2 border-text pb-3">
          <div className="min-w-0">
            <p className={cx(FIELD_LABEL, "m-0")}>{teamName}</p>
            <h1 className="m-0 font-display text-display-md font-bold leading-tight">{game.name || "Untitled game"}</h1>
          </div>
          {game.date && <p className="m-0 flex-none text-sm text-text-dim">{formatGameDate(game.date)}</p>}
        </header>

        {squad.length > 0 && (withSquad || overviews.length > 0) && (
          <div className={cx("flex gap-5", stacked ? "flex-col" : "break-inside-avoid items-start")}>
            {withSquad && (
              <section className="flex min-w-0 flex-1 flex-col gap-2">
                <h2 className="m-0 font-display text-display-sm font-bold">Squad</h2>
                <div className="flex items-start gap-5">
                  {(stacked ? [squad.slice(0, half), squad.slice(half)] : [squad]).map((column, i) => (
                    <table key={i} className="min-w-0 flex-1 border-collapse text-left text-sm">
                      <tbody>
                        {column.map((p) => (
                          <tr key={p.id} className="border-b border-text/15 last:border-0">
                            <td className="w-8 py-0.5 pr-2 text-right font-display font-bold tabular-nums">
                              {p.number}
                            </td>
                            <td className="py-0.5 pr-2">{p.name}</td>
                            <td className="py-0.5 text-right whitespace-nowrap">
                              <span className="inline-flex gap-1">
                                <PositionChip position={p.main} />
                                {p.secondary.map((s) => (
                                  <PositionChip key={s} position={s} secondary />
                                ))}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ))}
                </div>
              </section>
            )}
            {overviews.length > 0 && (
              <section className={cx("flex flex-col gap-2", !stacked && "w-[42%] flex-none")}>
                <h2 className="m-0 font-display text-display-sm font-bold">Overview</h2>
                <div className={cx("grid gap-2", stacked && "grid-cols-2")}>
                  {[...overviews].sort().map((shift) => (
                    <OverviewSlip key={shift} teamName={teamName} squad={squad} shift={Number(shift)} compact />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {rotations.length === 0 && (
          <p className="m-0 italic text-text-dim">No rotation has a version chosen to print.</p>
        )}

        {rotations.map((rotation) => {
          const shifts = sortShifts(rotation, players, rotation.printShifts);
          const subs = rotation.positions.flatMap((id, index) =>
            id && rotation.alternates[id]?.length ? [{ starter: id, index, alts: rotation.alternates[id] }] : []
          );

          return (
            <section key={rotation.id} className="flex break-inside-avoid flex-col gap-2">
              <h2 className="m-0 font-display text-display-sm font-bold">{rotation.name}</h2>
              <div className="grid grid-cols-3 gap-x-4 gap-y-2">
                {shifts.map((shift) => (
                  <RotationSlip
                    key={shift}
                    teamName={teamName}
                    rotation={rotation}
                    players={players}
                    shift={shift}
                    compact
                  />
                ))}
                {(subs.length > 0 || rotation.notes.trim()) && (
                  <div
                    className={cx(
                      "text-sm",
                      shifts.length % 3 === 0 && "col-span-3 grid grid-cols-2 gap-6 border-t border-text/25 pt-2",
                      shifts.length % 3 === 1 && "col-span-2 flex flex-col gap-3",
                      shifts.length % 3 === 2 && "flex flex-col gap-3"
                    )}
                  >
                    {subs.length > 0 && (
                      <div className="flex flex-col gap-1.5">
                        <p className={cx(FIELD_LABEL, "m-0")}>Planned subs</p>
                        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
                          {subs.map(({ starter, index, alts }) => (
                            <li key={starter} className="flex gap-2">
                              <span className="w-6 flex-none font-mono text-2xs leading-5 text-text-dim">
                                {ROMAN[index]}
                              </span>
                              <span>
                                <span className="font-semibold">{label(starter)}</span>
                                <span className="text-text-dim"> ⇄ </span>
                                {alts.map(label).join(", ")}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {rotation.notes.trim() && (
                      <div className="flex flex-col gap-1.5">
                        <p className={cx(FIELD_LABEL, "m-0")}>Notes</p>
                        <p className="m-0 whitespace-pre-line">{rotation.notes}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          );
        })}

        {blanks > 0 && (
          <section className="grid grid-cols-4 gap-2" aria-label="Blank slips">
            {Array.from({ length: blanks }, (_, i) => (
              <RotationSlip key={i} teamName={teamName} compact />
            ))}
          </section>
        )}
      </div>
    </PrintView>
  );
}
