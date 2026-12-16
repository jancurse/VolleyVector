import { useState } from "react";
import type { JSX } from "react";
import { Download } from "lucide-react";

import { download } from "../../bundle/download";
import { Button } from "../../ui/Button";
import { Checkbox } from "../../ui/Checkbox";
import { Dialog } from "../../ui/Dialog";
import { Field } from "../../ui/Field";
import { CALLOUT_WARN, FOOTNOTE, PANEL_TITLE, SUBPANEL } from "../../ui/styles";
import { ToggleGroup } from "../../ui/ToggleGroup";
import { useCopyLabel } from "../../ui/useCopyLabel";
import { coachPrompt, hasRotation, setContext, skillZip } from "../astra/instructions";
import { RELEASE } from "../astra/release";
import { readTime } from "../setDraft";
import type { MatchMeta } from "../types";
import { DraftImport } from "./DraftImport";
import type { DraftImportProps } from "./DraftImport";
import { VideoTimeField } from "./VideoTimeField";

type AiDraftDialogProps = DraftImportProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where the video is now, in seconds. */
  videoTime: () => number;
  onMeta: (meta: Partial<MatchMeta>) => void;
};

/** Having an assistant outside the app draft the set: what it needs to know, the prompt for it, and its answer. */
export function AiDraftDialog({
  open,
  onOpenChange,
  data,
  roster,
  duration,
  videoTime,
  onMeta,
  onImport,
}: AiDraftDialogProps): JSX.Element {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [clip, setClip] = useState("");
  const [typing, setTyping] = useState(false);
  const [names, setNames] = useState(true);
  const [rotation, setRotation] = useState(true);
  const short = useCopyLabel();
  const full = useCopyLabel();
  const start = from.trim() ? readTime(from) : 0;
  const end = to.trim() ? readTime(to) : undefined;
  const offset = clip.trim() ? readTime(clip) : 0;
  const times = start !== null &&
    end !== null &&
    offset !== null &&
    (end === undefined || end > start) && { start, end, offset };
  const context =
    data.meta.ourHalf && times
      ? setContext(data, roster, names && data.players.length > 0, rotation, times.start, times.end, times.offset)
      : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Draft with AI">
      <p className="m-0 text-sm text-text-dim">
        An assistant watches the video and drafts your team’s touches. You then say who each player is and check every
        touch.
      </p>

      <section className={SUBPANEL} aria-labelledby="ai-video-title">
        <h2 id="ai-video-title" className={PANEL_TITLE}>
          1. The video
        </h2>
        <Field label="Our half of the court">
          <div>
            <ToggleGroup
              ariaLabel="Our half of the court"
              value={data.meta.ourHalf ?? ""}
              onValueChange={(v) => onMeta({ ourHalf: v === "near" ? "near" : "far" })}
              items={[
                { value: "near", label: "Near the camera" },
                { value: "far", label: "Far from the camera" },
              ]}
            />
          </div>
        </Field>
        <div className="flex flex-wrap gap-3" onFocus={() => setTyping(true)} onBlur={() => setTyping(false)}>
          <VideoTimeField
            label="Set starts at"
            value={from}
            placeholder="0:00"
            videoTime={videoTime}
            onChange={setFrom}
          />
          <VideoTimeField label="Set ends at" value={to} placeholder="the end" videoTime={videoTime} onChange={setTo} />
          <VideoTimeField
            label="Clip starts at"
            value={clip}
            placeholder="0:00"
            videoTime={videoTime}
            onChange={setClip}
          />
        </div>
        <p className={FOOTNOTE}>
          Set a clip start only if you give the assistant a shorter clip: where that clip begins in this video.
        </p>
        {!times && !typing && (
          <p role="alert" className={CALLOUT_WARN}>
            Give the times as MM:SS, the end after the start.
          </p>
        )}
      </section>

      <section className={SUBPANEL} aria-labelledby="ai-prompt-title">
        <h2 id="ai-prompt-title" className={PANEL_TITLE}>
          2. The assistant
        </h2>
        <p className="m-0 text-sm">
          Use Astra 6.3 in Codex or ChatGPT. Install the skill once, then give it the video with the prompt. Only share
          footage you may share.
        </p>
        {data.players.length > 0 && (
          <Checkbox ariaLabel="Include player names" checked={names} onCheckedChange={setNames}>
            Include player names, numbers, and positions
          </Checkbox>
        )}
        {hasRotation(data) && (
          <Checkbox ariaLabel="Include the starting rotation" checked={rotation} onCheckedChange={setRotation}>
            Include the starting rotation, with numbers and positions
          </Checkbox>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button disabled={!context} onClick={() => context && short.copy(coachPrompt(context, false))}>
            {short.copied ? "Copied" : "Copy prompt"}
          </Button>
          <Button
            variant="ghost"
            paired
            onClick={() => download(skillZip(), `touch-draft-${RELEASE}.zip`, "application/zip")}
          >
            <Download size={15} aria-hidden="true" /> Download skill
          </Button>
          <Button
            variant="text"
            paired
            disabled={!context}
            title="Holds the skill’s instructions, for an assistant without it"
            onClick={() => context && full.copy(coachPrompt(context, true))}
          >
            {full.copied ? "Copied" : "Copy full prompt"}
          </Button>
          {import.meta.env.DEV && (
            <Button
              variant="text"
              paired
              onClick={() => download(skillZip(true), "touch-draft-dev.zip", "application/zip")}
            >
              Download development skill
            </Button>
          )}
        </div>
        {!data.meta.ourHalf && <p className={FOOTNOTE}>Choose our half to copy a prompt.</p>}
      </section>

      <section className={SUBPANEL} aria-labelledby="ai-import-title">
        <h2 id="ai-import-title" className={PANEL_TITLE}>
          3. The draft
        </h2>
        <DraftImport data={data} roster={roster} duration={duration} onImport={onImport} />
      </section>

      <div className="flex justify-end">
        <Button variant="ghost" onClick={() => onOpenChange(false)}>
          Close
        </Button>
      </div>
    </Dialog>
  );
}
