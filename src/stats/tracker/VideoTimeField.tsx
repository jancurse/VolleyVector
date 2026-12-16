import type { JSX } from "react";
import { Timer } from "lucide-react";

import { Field } from "../../ui/Field";
import { IconButton } from "../../ui/IconButton";
import { Input } from "../../ui/Input";
import { formatTime } from "../exporters";

/** A time in the video, typed or taken from where the video is. */
export function VideoTimeField({
  label,
  value,
  placeholder,
  videoTime,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  /** Where the video is now, in seconds. */
  videoTime: () => number;
  onChange: (value: string) => void;
}): JSX.Element {
  return (
    <div className="flex items-end gap-1">
      <Field label={label} className="w-32">
        <Input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      </Field>
      <IconButton
        variant="plain"
        aria-label={`${label}: use the video’s time`}
        tooltip="Use the video’s time"
        onClick={() => onChange(formatTime(videoTime()))}
      >
        <Timer size={16} aria-hidden="true" />
      </IconButton>
    </div>
  );
}
