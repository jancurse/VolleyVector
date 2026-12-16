import { useState } from "react";
import type { JSX } from "react";

import type { RosterPlayer } from "../../games/types";
import { FileButton } from "../../ui/FileButton";
import { CALLOUT_NOTE, CALLOUT_WARN, FOOTNOTE } from "../../ui/styles";
import { parseTouchDraft, proposedMatch } from "../astra/import";
import type { AppData, SetDraft } from "../types";

export type DraftImportProps = {
  data: AppData;
  roster: readonly RosterPlayer[];
  /** The video's length in seconds, or 0 while unknown. */
  duration: number;
  onImport: (draft: SetDraft) => void;
};

/** Reading the assistant's file into the set, with a name suggested for each player it recognised. */
export function DraftImport({ data, roster, duration, onImport }: DraftImportProps): JSX.Element {
  const [error, setError] = useState("");

  const read = async (file: File) => {
    try {
      const draft = parseTouchDraft(JSON.parse(await file.text()), data, duration);
      const players = draft.astra.players.map((p) => ({ ...p, match: proposedMatch(p, data, roster) }));

      onImport({ ...draft, astra: { ...draft.astra, players } });
    } catch (e) {
      setError(
        e instanceof Error && !(e instanceof SyntaxError)
          ? e.message
          : "This file isn’t a draft. Choose the draft.json from the assistant."
      );
    }
  };

  if (data.events.length || data.draft)
    return (
      <p className={CALLOUT_NOTE}>A draft can only be imported into a set with no stats, marks, or other draft.</p>
    );

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <FileButton onFiles={([file]) => file && void read(file)}>Import touch draft…</FileButton>
        <p className={FOOTNOTE}>The draft.json file the assistant gives you.</p>
      </div>
      {error && (
        <p role="alert" className={CALLOUT_WARN}>
          {error}
        </p>
      )}
    </>
  );
}
