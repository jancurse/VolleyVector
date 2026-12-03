import { supabase } from "../supabase/client";

// The client side of the assistant. The ask-guide Edge Function holds the API key and the guide; this sends the
// conversation and the page context, and streams the answer back as plain text.

export type Turn = { role: "user" | "assistant"; content: string };

export type AskResult = { error: string | null; left: number | null };

// The function accepts at most 20 turns; keep the latest odd number of them so the conversation still opens
// with a question.
const MAX_TURNS = 19;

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
      body: JSON.stringify({ messages: turns.slice(-MAX_TURNS), context }),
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
