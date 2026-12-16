import type { JSX, ReactNode } from "react";

import { cx, ENTRY_STEP_ACTIVE, ENTRY_STEP_WIDTH, ENTRY_STEP_WIDTH_WIDE } from "../../ui/styles";

/** One step of the stat entry (player, skill, result, zone), highlighted while it waits for input. */
export function EntrySection({
  title,
  active,
  hint,
  action,
  wide,
  children,
}: {
  title: string;
  active: boolean;
  hint?: string;
  /** A control beside the title (the players' Change button). */
  action?: ReactNode;
  /** Holds more than two choices across, so takes more of the side-by-side row. */
  wide?: boolean;
  children: ReactNode;
}): JSX.Element {
  return (
    <section
      aria-label={title}
      className={cx(
        "-m-2 rounded-lg p-2 transition-colors duration-150 ease-settle",
        wide ? ENTRY_STEP_WIDTH_WIDE : ENTRY_STEP_WIDTH,
        active && ENTRY_STEP_ACTIVE
      )}
    >
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2">
        <div className="flex items-baseline gap-2">
          <h3 className="m-0 text-sm font-semibold text-text">{title}</h3>
          {action}
        </div>
        {hint && (
          <span
            className={cx(
              "text-xs whitespace-nowrap pointer-coarse:hidden",
              active ? "font-semibold text-accent" : "text-text-dim"
            )}
          >
            {hint}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}
