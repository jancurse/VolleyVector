import { useCallback, useEffect, useRef, useState } from "react";

import { askAssistant } from "./askAssistant";
import type { Turn } from "./askAssistant";

export type Assistant = {
  turns: Turn[];
  /** The answer streaming in, or null when none is. */
  answer: string | null;
  error: string | null;
  /** Questions left today, once the server has said. */
  left: number | null;
  /** Ask a question. Resolves to whether it was answered, so a failed question can go back in the field. */
  ask: (question: string, context: string) => Promise<boolean>;
  reset: () => void;
};

/** The conversation with the assistant. It lives above the routes, so it carries on across pages. */
export function useAssistant(): Assistant {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [answer, setAnswer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  const ask = useCallback(
    async (question: string, context: string) => {
      const asked = [...turns, { role: "user" as const, content: question }];
      const controller = new AbortController();

      abort.current?.abort();
      abort.current = controller;
      setTurns(asked);
      setAnswer("");
      setError(null);

      let text = "";
      const result = await askAssistant(
        asked,
        context,
        (streamed) => {
          text = streamed;
          setAnswer(streamed);
        },
        controller.signal
      );

      if (controller.signal.aborted) return false;
      setAnswer(null);
      if (result.left !== null) setLeft(result.left);

      if (text.trim()) {
        setTurns([...asked, { role: "assistant", content: text }]);
        if (result.error) setError(result.error);

        return true;
      }

      setTurns(turns);
      setError(result.error ?? "No answer came back. Please ask again.");

      return false;
    },
    [turns]
  );

  const reset = useCallback(() => {
    abort.current?.abort();
    setTurns([]);
    setAnswer(null);
    setError(null);
  }, []);

  return { turns, answer, error, left, ask, reset };
}
