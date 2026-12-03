import { forwardRef } from "react";
import type { ComponentPropsWithoutRef } from "react";

import { cx } from "./styles";

// A text field that grows with its content from the size's floor up to its cap (field-sizing; older browsers keep
// the floor and scroll internally). The full size is a markdown description, the compact size the shorter
// step-instruction field beside it, and the line size a one-line field that grows to a few lines (the assistant's
// question).
type TextareaProps = ComponentPropsWithoutRef<"textarea"> & {
  size?: "full" | "compact" | "line";
};

const BASE =
  "w-full field-sizing-content border border-border bg-control text-text font-ui text-base leading-[1.55] px-3 rounded-lg transition-[border-color] duration-150 ease-settle focus:outline-none focus:border-accent placeholder:text-text-dim";

const SIZES = {
  full: "resize-y max-h-[60vh] py-3 min-h-[190px]",
  compact: "resize-y max-h-[60vh] py-3 min-h-[96px]",
  line: "resize-none max-h-32 py-2 min-h-10",
};

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { size = "full", className, ...props },
  ref
) {
  return <textarea ref={ref} className={cx(BASE, SIZES[size], className)} {...props} />;
});
