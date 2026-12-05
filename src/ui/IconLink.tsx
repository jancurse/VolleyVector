import type { ComponentPropsWithoutRef, JSX } from "react";

import { cx, iconButtonClass } from "./styles";
import type { IconButtonSize, IconButtonVariant } from "./styles";
import { Tooltip } from "./Tooltip";

// A square icon-only link: IconButton's look and tooltip on an anchor, for an icon that leads somewhere.
// `aria-label` is required since there is no visible text, and is the tooltip too.
type IconLinkProps = ComponentPropsWithoutRef<"a"> & {
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  "aria-label": string;
};

export function IconLink({ variant = "control", size = "md", className, ...props }: IconLinkProps): JSX.Element {
  return (
    <Tooltip label={props["aria-label"]}>
      <a className={cx(iconButtonClass(variant, size), className)} {...props} />
    </Tooltip>
  );
}
