import { expect, test } from "vitest";

import { guideMarkdown } from "../../src/guide/guideMarkdown";
import { GUIDE_TOPICS } from "../../src/guide/guideContent";

test("the guide renders every topic with its page link", () => {
  const md = guideMarkdown();

  for (const topic of GUIDE_TOPICS) {
    expect(md).toContain(`## ${topic.title}\n\nGuide page: /guide/${topic.id}`);
  }
});
