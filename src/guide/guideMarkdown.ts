import { GUIDE_LEDE, GUIDE_TOPICS } from "./guideContent";
import type { GuideTopic } from "./guideContent";
import { guideHref } from "./guideHref";
import { GUIDE_TITLES } from "./guideTopics";

// The whole guide as one markdown document: the assistant's knowledge. The ask-guide Edge Function cannot import
// the guide (it is Deno, and the guide carries icons), so scripts/generate-assistant-guide.ts writes this document
// into the function's `guide.ts` at deploy.

function topicMarkdown(topic: GuideTopic): string {
  const parts = [`## ${topic.title}`, `Guide page: ${guideHref(topic.id)}`];

  if (topic.who) parts.push(`For: ${topic.who}`);
  parts.push(topic.intro);

  if (topic.concepts) parts.push(topic.concepts.map((c) => `- **${c.term}**: ${c.text}`).join("\n"));

  for (const task of topic.tasks ?? []) {
    parts.push(
      [
        `### ${task.title}`,
        ...(task.intro ? [task.intro] : []),
        task.steps.map((step, i) => `${i + 1}. ${step}`).join("\n"),
        ...(task.after ? [task.after] : []),
      ].join("\n\n")
    );
  }

  for (const ref of topic.references ?? []) {
    parts.push(
      [
        `### ${ref.title}`,
        ...(ref.intro ? [ref.intro] : []),
        ref.rows.map(([term, text]) => `- ${ref.keys ? `\`${term}\`` : `**${term}**`}: ${text}`).join("\n"),
      ].join("\n\n")
    );
  }

  if (topic.tips) parts.push(["### Tips", topic.tips.map((tip) => `- ${tip}`).join("\n")].join("\n\n"));
  if (topic.related) parts.push(`Related: ${topic.related.map((id) => GUIDE_TITLES[id]).join(", ")}`);

  return parts.join("\n\n");
}

/** The user guide, every topic in order, as markdown. */
export function guideMarkdown(): string {
  return ["# VolleyVector user guide", GUIDE_LEDE, ...GUIDE_TOPICS.map(topicMarkdown)].join("\n\n") + "\n";
}
