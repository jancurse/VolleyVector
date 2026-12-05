import type { AnchorHTMLAttributes, MouseEvent } from "react";

import { buildPath } from "../routing/route";
import type { GuideTopicId } from "./guideTopics";

/** The address of a guide topic, or of the guide's overview. */
export const guideHref = (topic: GuideTopicId | null): string => buildPath({ kind: "guide", topic });

/** What makes an anchor a real link into the guide: a plain click moves within the app through `onOpen`, and
 *  the browser handles the rest, so the link opens in a new tab on request. */
export const guideLink = (
  topic: GuideTopicId | null,
  onOpen: (topic: GuideTopicId | null) => void
): AnchorHTMLAttributes<HTMLAnchorElement> => ({
  href: guideHref(topic),
  onClick: (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    event.preventDefault();
    onOpen(topic);
  },
});
