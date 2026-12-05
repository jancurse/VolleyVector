import { useEffect } from "react";
import type { JSX } from "react";
import { ArrowLeft, Bot } from "lucide-react";

import { Button } from "../ui/Button";
import { PAGE } from "../ui/styles";
import { GuideArticle } from "./GuideArticle";
import { guideTopic } from "./guideContent";
import type { GuideTopicId } from "./guideTopics";
import { guideLink } from "./guideHref";
import { GuideNav } from "./GuideNav";
import { GuideOverview } from "./GuideOverview";

type GuidePageProps = {
  /** The open topic from the URL; anything that names no topic shows the overview. */
  topicId: string | null;
  onOpen: (topic: GuideTopicId | null) => void;
  /** Opens the assistant, which answers from this guide. */
  onAsk: () => void;
};

/** The user guide at `/guide`: an overview of every topic, and one page per topic at `/guide/<topic>`. */
export function GuidePage({ topicId, onOpen, onAsk }: GuidePageProps): JSX.Element {
  const topic = guideTopic(topicId);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [topicId]);

  const link = (id: GuideTopicId | null) => guideLink(id, onOpen);
  const ask = (
    <Button variant="ghost" size="sm" className="self-start" onClick={onAsk}>
      <Bot size={15} aria-hidden="true" /> Ask a question
    </Button>
  );

  if (!topic)
    return (
      <section className={PAGE}>
        <GuideOverview link={link} ask={ask} />
      </section>
    );

  return (
    <section className={PAGE}>
      <div className="flex items-center justify-between gap-3">
        <a
          {...link(null)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-text-dim no-underline hover:text-text"
        >
          <ArrowLeft size={15} aria-hidden="true" /> All topics
        </a>
        {ask}
      </div>
      <div className="flex items-start gap-12">
        <GuideArticle topic={topic} link={link} />
        <GuideNav activeId={topic.id} link={link} />
      </div>
    </section>
  );
}
