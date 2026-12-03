import type { JSX } from "react";

import { BrandMark } from "../shell/BrandMark";
import { Button } from "../ui/Button";

// The top bar's way into the assistant, on every page of the signed-in app.
export function AskButton({ open, onToggle }: { open: boolean; onToggle: () => void }): JSX.Element {
  return (
    <Button variant="ghost" size="sm" aria-expanded={open} aria-haspopup="dialog" onClick={onToggle}>
      <BrandMark size={14} />
      Ask
    </Button>
  );
}
