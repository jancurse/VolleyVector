import { useState } from "react";
import type { JSX } from "react";

import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { Field } from "../../ui/Field";
import { Input } from "../../ui/Input";
import { Select } from "../../ui/Select";
import { AstraDraft } from "../astra/AstraDraft";
import type { AstraProps } from "../astra/AstraDraft";
import { formatTime } from "../exporters";
import { readTime } from "../setDraft";
import type { AppData, MatchMeta, SetDraft } from "../types";

type AiDraftDialogProps = {
  astra: AstraProps;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  meta: MatchMeta;
  /** Where the video is now, in seconds. */
  videoTime: () => number;
  onMeta: (meta: Partial<MatchMeta>) => void;
};

const HALVES = [
  { value: "", label: "Choose…" },
  { value: "near", label: "Near the camera" },
  { value: "far", label: "Far from the camera" },
];

export function AiDraftDialog({ astra, open, onOpenChange, meta, videoTime, onMeta }: AiDraftDialogProps): JSX.Element {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  // A review not applied yet outlives closing the dialog, but only while the events and draft it was made on stand.
  const [held, setHeld] = useState<{ draft: SetDraft; data: AppData }>();
  const { data } = astra;
  const pending = held?.data.events === data.events && held.data.draft === data.draft ? held.draft : undefined;
  const start = from.trim() ? readTime(from) : 0;
  const end = to.trim() ? readTime(to) : undefined;

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Draft with AI" size="wide">
      <Field label="Our half of the court">
        <Select
          ariaLabel="Our half of the court"
          value={meta.ourHalf ?? ""}
          onValueChange={(v) => onMeta({ ourHalf: v === "near" || v === "far" ? v : undefined })}
          options={HALVES}
        />
      </Field>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Set starts at" className="w-28">
          <Input value={from} placeholder="0:00" onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Button variant="ghost" paired onClick={() => setFrom(formatTime(videoTime()))}>
          Use current video time
        </Button>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Set ends at" className="w-28">
          <Input value={to} placeholder="the end" onChange={(e) => setTo(e.target.value)} />
        </Field>
        <Button variant="ghost" paired onClick={() => setTo(formatTime(videoTime()))}>
          Use current video time
        </Button>
      </div>
      <AstraDraft
        {...astra}
        start={start}
        end={end}
        pending={pending}
        onPending={(draft) => setHeld({ draft, data })}
        onApply={(draft) => {
          setHeld(undefined);
          astra.onApply(draft);
        }}
      />

      <Button variant="ghost" className="self-end" onClick={() => onOpenChange(false)}>
        Close
      </Button>
    </Dialog>
  );
}
