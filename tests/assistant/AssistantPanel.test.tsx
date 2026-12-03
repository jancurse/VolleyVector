import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import type { JSX } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { AssistantPanel } from "../../src/assistant/AssistantPanel";
import { useAssistant } from "../../src/assistant/useAssistant";

// The panel runs on the real conversation hook. Supabase (the session) and fetch (the ask-guide function) are
// the external dependencies: fetch records each request and answers with the response set per test.
vi.mock("../../src/supabase/client", () => ({
  supabase: { auth: { getSession: () => Promise.resolve({ data: { session: { access_token: "token" } } }) } },
}));

let reply: () => Response;
const requests: { messages: unknown; context: string }[] = [];

beforeEach(() => {
  requests.length = 0;
  vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
    requests.push(JSON.parse(init.body));

    return reply();
  });
});

const streamed = (chunks: string[], left = 7): Response =>
  new Response(
    new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
        controller.close();
      },
    }),
    { headers: { "x-questions-left": String(left) } }
  );

function Harness(): JSX.Element {
  const [open, setOpen] = useState(true);

  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      <AssistantPanel
        open={open}
        onClose={() => setOpen(false)}
        assistant={useAssistant()}
        context="Page: A board's view"
        crumbs={[
          { label: "Demo Team", route: { kind: "root" } },
          { label: "Serve receive", route: { kind: "root" } },
        ]}
        suggestions={["How do I share this board?"]}
      />
    </>
  );
}

describe("AssistantPanel", () => {
  test("asks a suggestion for this page and streams the answer", async () => {
    reply = () => streamed(["Press **More actions**, then ", "**Share…**. See [Share](/guide/share)."]);
    render(<Harness />);

    expect(screen.getByText("Serve receive")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "How do I share this board?" }));

    expect(await screen.findByRole("link", { name: "Share" })).toHaveAttribute("target", "_blank");
    expect(screen.getByText("More actions")).toBeInTheDocument();
    expect(screen.getByText(/7 questions left today/)).toBeInTheDocument();
    expect(requests).toEqual([
      { messages: [{ role: "user", content: "How do I share this board?" }], context: "Page: A board's view" },
    ]);
  });

  test("follows up with the whole conversation, then starts a new one", async () => {
    reply = () => streamed(["Press **Add step**."]);
    render(<Harness />);

    await userEvent.type(screen.getByLabelText("Your question"), "How do I animate?{Enter}");
    await screen.findByText("Add step");
    await userEvent.type(screen.getByLabelText("Your question"), "And then?{Enter}");
    await screen.findByText("And then?");

    expect(requests[1].messages).toEqual([
      { role: "user", content: "How do I animate?" },
      { role: "assistant", content: "Press **Add step**." },
      { role: "user", content: "And then?" },
    ]);

    await userEvent.click(screen.getByRole("button", { name: "New conversation" }));
    expect(screen.queryByText("And then?")).not.toBeInTheDocument();
  });

  test("a refused question shows why and goes back in the field", async () => {
    reply = () => Response.json({ error: "You have asked 40 questions in the last day." }, { status: 429 });
    render(<Harness />);

    await userEvent.type(screen.getByLabelText("Your question"), "How do I print?{Enter}");

    expect(await screen.findByText("You have asked 40 questions in the last day.")).toBeInTheDocument();
    expect(screen.getByLabelText("Your question")).toHaveValue("How do I print?");
  });

  test("Escape closes it and returns focus to what opened it", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByLabelText("Your question")).toHaveFocus();

    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open" })).toHaveFocus();
  });
});
