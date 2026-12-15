import { useState } from "react";
import type { JSX } from "react";
import { Download } from "lucide-react";

import { download } from "../../bundle/download";
import type { RosterPlayer } from "../../games/types";
import { Button } from "../../ui/Button";
import { Checkbox } from "../../ui/Checkbox";
import { Field } from "../../ui/Field";
import { FileButton } from "../../ui/FileButton";
import { Input } from "../../ui/Input";
import { Textarea } from "../../ui/Textarea";
import { CALLOUT_WARN } from "../../ui/styles";
import { useCopyLabel } from "../../ui/useCopyLabel";
import type { AppData, SetDraft } from "../types";
import { readTime } from "../setDraft";
import { coachPrompt, hasRotation, RELEASE, setContext, skillZip } from "./instructions";
import { parseTouchDraft, proposedMatch } from "./import";
import { PlayerReview } from "./PlayerReview";

export type AstraProps = {
  data: AppData;
  roster: readonly RosterPlayer[];
  duration: number;
  url?: string;
  onApply: (draft: SetDraft) => void;
};
export function AstraDraft({
  data,
  roster,
  duration,
  url,
  onApply,
  start,
  end,
  pending,
  onPending,
}: AstraProps & {
  start: number | null;
  end?: number | null;
  /** The review as it stands, not applied yet. */
  pending?: SetDraft;
  onPending: (draft: SetDraft) => void;
}): JSX.Element {
  const current = pending ?? (data.draft?.astra ? data.draft : undefined);
  const [names, setNames] = useState(!!data.players.length);
  const [rotation, setRotation] = useState(hasRotation(data));
  const [offset, setOffset] = useState("");
  const [error, setError] = useState("");
  const [review, setReview] = useState(!!current);
  const short = useCopyLabel();
  const full = useCopyLabel();
  const shift = offset.trim() ? readTime(offset) : 0;
  const context =
    data.meta.ourHalf && shift !== null && start !== null && end !== null && (end === undefined || end > start)
      ? setContext(data, roster, names, rotation, start, end, shift)
      : "";
  const read = async (file: File) => {
    try {
      const draft = parseTouchDraft(JSON.parse(await file.text()), data, duration);

      draft.astra.players = draft.astra.players.map((p) => ({ ...p, match: proposedMatch(p, data, roster) }));
      onPending(draft);
      setReview(true);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Cannot read draft.");
    }
  };

  if (review && current)
    return (
      <>
        <h3 className="m-0 font-semibold">Review players</h3>
        <PlayerReview
          draft={current}
          data={data}
          url={url}
          onChange={onPending}
          onBack={() => setReview(false)}
          onApply={onApply}
        />
      </>
    );

  return (
    <>
      <div className="flex flex-col gap-2 text-sm">
        <strong>Astra 6.3 only · {RELEASE}</strong>
        <p className="m-0 text-text-dim">
          Give Codex the video path or attach the video in ChatGPT. Use footage you can share. Only the selected context
          goes into the prompt.
        </p>
        <div className="flex flex-wrap gap-3">
          <Checkbox
            ariaLabel="Include lineup"
            checked={names}
            disabled={!data.players.length}
            onCheckedChange={setNames}
          >
            Include lineup
          </Checkbox>
          <Checkbox
            ariaLabel="Include starting rotation"
            checked={rotation}
            disabled={!hasRotation(data)}
            onCheckedChange={setRotation}
          >
            Include starting rotation
          </Checkbox>
        </div>
        <Field label="Clip start on the tracker clock">
          <Input placeholder="0 for the same video" value={offset} onChange={(e) => setOffset(e.target.value)} />
        </Field>
        {context ? (
          <Textarea size="line" aria-label="Set context" readOnly value={context} />
        ) : (
          <p className="m-0 text-text-dim">Choose our half and check the times to copy a prompt.</p>
        )}
        <p className="m-0">
          Install the skill or ask the agent to unpack it and follow SKILL.md. Then paste the short prompt.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => download(skillZip(), "touch-draft-" + RELEASE + ".zip", "application/zip")}>
            <Download size={15} />
            Download skill
          </Button>
          <Button variant="ghost" paired disabled={!context} onClick={() => short.copy(coachPrompt(context, false))}>
            {short.copied ? "Copied" : "Copy short prompt"}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span>Without the skill</span>
          <Button variant="text" disabled={!context} onClick={() => full.copy(coachPrompt(context, true))}>
            {full.copied ? "Copied" : "Copy full prompt"}
          </Button>
        </div>
        {import.meta.env.DEV && (
          <Button
            variant="text"
            className="self-start"
            onClick={() => download(skillZip(true), "touch-draft-dev.zip", "application/zip")}
          >
            Download development skill
          </Button>
        )}
      </div>
      {current ? (
        <Button variant="ghost" onClick={() => setReview(true)}>
          Review players
        </Button>
      ) : data.events.length || data.draft ? (
        <p className={CALLOUT_WARN}>Import requires a set with no recorded play or draft.</p>
      ) : (
        <FileButton onFiles={(files) => void read(files[0])}>Import touch draft…</FileButton>
      )}
      {current && !data.draft && (
        <FileButton onFiles={(files) => void read(files[0])}>Choose another draft…</FileButton>
      )}
      {error && (
        <p role="alert" className={CALLOUT_WARN}>
          {error}
        </p>
      )}
    </>
  );
}
