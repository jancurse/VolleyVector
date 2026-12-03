import type { JSX, ReactNode } from "react";

import { FLOATING_PANEL } from "./styles";

// A non-modal window floating over the page: the page behind it stays usable, so it can stay open while the user
// works. It stays mounted while closed (hidden and inert), so what it holds survives closing it. Escape inside it
// closes it.
type FloatingPanelProps = {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
};

export function FloatingPanel({ open, onClose, label, children }: FloatingPanelProps): JSX.Element {
  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-label={label}
      aria-hidden={!open}
      inert={!open}
      data-closed={open ? undefined : ""}
      className={FLOATING_PANEL}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      {children}
    </section>
  );
}
