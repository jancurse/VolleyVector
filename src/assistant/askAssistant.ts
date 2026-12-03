import { supabase } from "../supabase/client";

// The client side of the assistant. The ask-guide Edge Function holds the API key and the guide; this sends the
// conversation and the page context, and streams the answer back as plain text.

export type Turn = { role: "user" | "assistant"; content: string };

export type AskResult = { error: string | null; left: number | null };

// The function's bounds on a conversation (ask-guide/index.ts): at most 20 turns, an answer of 3000 characters,
// and 15000 in all.
const MAX_TURNS = 20;
const MAX_ANSWER = 3000;
const MAX_TOTAL = 15000;

/** The conversation within the function's bounds: long answers cut short, then the oldest exchanges dropped. */
export function fitTurns(turns: readonly Turn[]): Turn[] {
  const fitted = turns.map((t) => (t.role === "assistant" ? { ...t, content: t.content.slice(0, MAX_ANSWER) } : t));
  const size = () => fitted.reduce((sum, t) => sum + t.content.length, 0);

  while (fitted.length > 1 && (fitted.length > MAX_TURNS || size() > MAX_TOTAL)) fitted.splice(0, 2);

  return fitted;
}

/** Ask the assistant. `onText` receives the answer so far as it streams in. */
export async function askAssistant(
  turns: readonly Turn[],
  context: string,
  onText: (text: string) => void,
  signal: AbortSignal
): Promise<AskResult> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;

  if (!token) return { error: "Sign in to ask the assistant.", left: null };

  let response: Response;

  try {
    response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ask-guide`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ messages: fitTurns(turns), context }),
      signal,
    });
  } catch {
    return { error: signal.aborted ? null : "Could not reach the assistant. Check your connection.", left: null };
  }

  if (!response.ok || !response.body) {
    const failure = (await response.json().catch(() => null)) as { error?: string } | null;

    return { error: failure?.error ?? "The assistant is unavailable. Please try again.", left: null };
  }

  const left = Number(response.headers.get("x-questions-left"));
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let text = "";

  try {
    for (;;) {
      const { done, value } = await reader.read();

      if (done) break;
      text += value;
      onText(text);
    }
  } catch {
    if (!signal.aborted) return { error: "The answer was cut off. Please ask again.", left };
  }

  return { error: null, left: Number.isFinite(left) ? left : null };
}
