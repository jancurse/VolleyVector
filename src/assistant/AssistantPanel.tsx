import { useEffect, useRef, useState } from "react";
import type { JSX } from "react";
import { ArrowUp, BookOpen, Bot, ChevronRight, MapPin, RotateCcw, X } from "lucide-react";
import { guideHref } from "../guide/guideHref";
import type { Crumb } from "../shell/breadcrumb";
import { FloatingPanel } from "../ui/FloatingPanel";
import { IconButton } from "../ui/IconButton";
import { IconLink } from "../ui/IconLink";
import { Markdown } from "../ui/Markdown";
import { ASK_QUESTION, ASK_SUGGESTION, FOOTNOTE, MUTED, cx } from "../ui/styles";
import { Textarea } from "../ui/Textarea";
import type { Assistant } from "./useAssistant";

// The assistant's window. It floats over the page without blocking it, so the user can follow an answer's
// steps with it open. The trail under its title shows the page it is answering for.
type AssistantPanelProps = {
  open: boolean;
  onClose: () => void;
  assistant: Assistant;
  /** Where the user is, sent with each question. */
  context: string;
  crumbs: readonly Crumb[];
  suggestions: readonly string[];
};

export function AssistantPanel({
  open,
  onClose,
  assistant,
  context,
  crumbs,
  suggestions,
}: AssistantPanelProps): JSX.Element {
  const { turns, answer, error, left, ask, reset } = assistant;
  const [question, setQuestion] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const pending = answer !== null;

  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [turns, answer, error]);

  const send = async (text: string) => {
    const q = text.trim();

    if (!q || pending) return;
    setQuestion("");
    if (!(await ask(q, context))) setQuestion(q);
  };

  return (
    <FloatingPanel open={open} onClose={onClose} label="Ask VolleyVector">
      <header className="flex flex-none flex-col gap-1 border-b border-border px-4 pt-3 pb-2.5">
        <div className="flex items-center gap-2">
          <Bot size={18} className="text-accent" aria-hidden="true" />
          <h2 className="m-0 flex-1 font-display text-display-xs font-bold text-text">Ask VolleyVector</h2>
          {turns.length > 0 && (
            <IconButton variant="plain" size="sm" aria-label="New conversation" onClick={reset}>
              <RotateCcw size={15} aria-hidden="true" />
            </IconButton>
          )}
          <IconLink
            variant="plain"
            size="sm"
            aria-label="Browse the guide"
            href={guideHref(null)}
            target="_blank"
            rel="noopener"
          >
            <BookOpen size={15} aria-hidden="true" />
          </IconLink>
          <IconButton variant="plain" size="sm" aria-label="Close" onClick={onClose}>
            <X size={16} aria-hidden="true" />
          </IconButton>
        </div>
        {crumbs.length > 0 && (
          <p className="m-0 flex min-w-0 items-center gap-1 text-xs text-text-dim" title="The page I'm answering for">
            <MapPin size={12} aria-hidden="true" className="flex-none text-accent" />
            <span className="sr-only">Answering for: </span>
            {crumbs.map((crumb, i) => (
              <span key={i} className="inline-flex min-w-0 items-center gap-1">
                {i > 0 && <ChevronRight size={11} aria-hidden="true" className="flex-none" />}
                <span className="truncate">{crumb.label}</span>
              </span>
            ))}
          </p>
        )}
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4" aria-live="polite">
        {turns.length === 0 && (
          <div className="flex flex-col gap-3">
            <p className="m-0 text-base text-text">
              Ask how to do anything in VolleyVector. I can see which page you’re on, so “here” works.
            </p>
            <div className="flex flex-col gap-2">
              {suggestions.map((s) => (
                <button key={s} type="button" className={ASK_SUGGESTION} onClick={() => void send(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {turns.map((turn, i) =>
          turn.role === "user" ? (
            <p key={i} className={ASK_QUESTION}>
              {turn.content}
            </p>
          ) : (
            <Markdown key={i} newTab>
              {turn.content}
            </Markdown>
          )
        )}
        {pending &&
          (answer ? (
            <Markdown newTab>{answer}</Markdown>
          ) : (
            <p className={cx(MUTED, "animate-pulse")}>Looking it up in the guide…</p>
          ))}
        {error && <p className="m-0 text-sm text-danger">{error}</p>}
        <div ref={end} />
      </div>

      <form
        className="flex flex-none flex-col gap-1.5 border-t border-border px-3 pt-3 pb-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send(question);
        }}
      >
        <div className="flex items-end gap-2">
          <Textarea
            ref={field}
            size="line"
            rows={1}
            maxLength={1500}
            aria-label="Your question"
            placeholder="How do I…"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(question);
              }
            }}
          />
          <IconButton type="submit" variant="accent" size="md" aria-label="Ask" disabled={pending || !question.trim()}>
            <ArrowUp size={18} aria-hidden="true" />
          </IconButton>
        </div>
        <p className={FOOTNOTE}>
          AI answers from the user guide, so check the steps against what you see.
          {left !== null && ` ${left} ${left === 1 ? "question" : "questions"} left today.`}
        </p>
      </form>
    </FloatingPanel>
  );
}
