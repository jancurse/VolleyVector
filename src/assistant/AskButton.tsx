import type { JSX } from "react";
import { Bot } from "lucide-react";

import { IconButton } from "../ui/IconButton";

// The top bar's way into the assistant, on every page of the signed-in app.
export function AskButton({ open, onToggle }: { open: boolean; onToggle: () => void }): JSX.Element {
  return (
    <IconButton
      variant="plain"
      aria-label="Ask"
      tooltip="Ask VolleyVector"
      tooltipSide="bottom"
      aria-expanded={open}
      aria-haspopup="dialog"
      className={open ? "text-accent" : undefined}
      onClick={onToggle}
    >
      <Bot size={22} aria-hidden="true" />
    </IconButton>
  );
}
