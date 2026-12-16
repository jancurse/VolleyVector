import type { JSX } from "react";
import { User } from "lucide-react";

import { Button } from "../../ui/Button";
import { Select } from "../../ui/Select";
import {
  CALLOUT_NOTE,
  cx,
  FOOTNOTE,
  PANEL,
  PANEL_SCROLL,
  PERSON_GRID,
  PERSON_PHOTO,
  PERSON_ROW,
} from "../../ui/styles";
import { Tooltip } from "../../ui/Tooltip";
import { RELEASE } from "../astra/release";
import type { DraftPerson } from "../setDraft";
import { Kbd } from "./Kbd";

type WhoIsWhoProps = {
  people: readonly DraftPerson[];
  /** The set's players to pick from. */
  players: readonly string[];
  /** The person last shown in the video. */
  current: string | undefined;
  /** The skill version the draft was made with. */
  release: string | undefined;
  /** Fill the pane it sits in and scroll inside it. */
  fill: boolean;
  onName: (id: string, name: string | undefined) => void;
  /** Jump the video to the person's next touch. */
  onShow: (person: DraftPerson) => void;
  /** Open the lineup and player list. */
  onPlayers: () => void;
  onDone: () => void;
};

/** Naming the people an imported draft followed, beside the video. A name counts for all of a person's touches. */
export function WhoIsWho({
  people,
  players,
  current,
  release,
  fill,
  onName,
  onShow,
  onPlayers,
  onDone,
}: WhoIsWhoProps): JSX.Element {
  const options = [{ value: "", label: "Choose name" }, ...players.map((p) => ({ value: p, label: p }))];

  return (
    <section className={cx(fill ? PANEL_SCROLL : PANEL, "@container")} aria-labelledby="who-title">
      <Button className="w-full" onClick={onDone}>
        Go to touches <Kbd onAccent>Enter</Kbd>
      </Button>
      <div className="flex flex-col gap-1">
        <div className="flex items-baseline gap-2">
          <h3 id="who-title" className="m-0 text-sm font-semibold text-text">
            Who is who
          </h3>
          <Button variant="text" size="sm" onClick={onPlayers} title="Lineup, substitutions, and the player list">
            Change players
          </Button>
        </div>
        <p className={FOOTNOTE}>Pick each player’s name. Click a picture to see their next touch in the video.</p>
      </div>
      {release !== RELEASE && (
        <p className={CALLOUT_NOTE}>
          This draft was made with version {release ?? "unknown"} of the skill. The current one is {RELEASE}: download
          it under Draft with AI… before the next set.
        </p>
      )}
      <ul className={PERSON_GRID}>
        {people.map((p) => (
          <li key={p.id} className={cx(PERSON_ROW, p.id === current && "bg-accent-weak")}>
            <Tooltip
              side="left"
              label={p.photo ? <img src={p.photo} alt="" className="h-60 rounded-xs" /> : "Show their next touch"}
            >
              <button
                type="button"
                className={PERSON_PHOTO}
                aria-label={`Show ${p.label}’s next touch`}
                onClick={() => onShow(p)}
              >
                {p.photo ? (
                  <img src={p.photo} alt="" className="h-full w-full object-cover" />
                ) : (
                  <User size={24} aria-hidden="true" />
                )}
              </button>
            </Tooltip>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-xs text-text-dim">
                {p.label}
                {!p.match && p.number !== null && ` · #${p.number}`} · {p.times.length}{" "}
                {p.times.length === 1 ? "touch" : "touches"}
              </span>
              <Select
                ariaLabel={`Name of ${p.label}`}
                value={p.match ?? ""}
                options={options}
                onValueChange={(name) => onName(p.id, name || undefined)}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
