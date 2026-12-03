import { describe, expect, test, vi } from "vitest";

import { fitTurns } from "../../src/assistant/askAssistant";
import type { Turn } from "../../src/assistant/askAssistant";

vi.mock("../../src/supabase/client", () => ({ supabase: {} }));

const exchange = (n: number, answer = "Answer"): Turn[] => [
  { role: "user", content: `Question ${n}` },
  { role: "assistant", content: answer },
];

describe("fitTurns", () => {
  test("keeps a short conversation as it is", () => {
    const turns = [...exchange(1), { role: "user" as const, content: "Question 2" }];

    expect(fitTurns(turns)).toEqual(turns);
  });

  test("cuts a long answer short", () => {
    const [, answer] = fitTurns([...exchange(1, "x".repeat(5000)), { role: "user", content: "Next" }]);

    expect(answer.content).toHaveLength(3000);
  });

  test("drops the oldest exchanges until it fits, still opening with a question", () => {
    const turns = [
      ...Array.from({ length: 12 }, (_, i) => exchange(i)).flat(),
      { role: "user" as const, content: "Last" },
    ];
    const fitted = fitTurns(turns);

    expect(fitted).toHaveLength(19);
    expect(fitted[0]).toEqual({ role: "user", content: "Question 3" });
    expect(fitted.at(-1)).toEqual({ role: "user", content: "Last" });
  });

  test("drops the oldest exchanges when the conversation is too long in all", () => {
    const turns = [...exchange(1, "x".repeat(3000)), ...exchange(2, "y".repeat(3000))];
    const long = [...turns, ...turns, ...turns, { role: "user" as const, content: "Last" }];

    expect(fitTurns(long).reduce((sum, t) => sum + t.content.length, 0)).toBeLessThanOrEqual(15000);
    expect(fitTurns(long)[0].role).toBe("user");
  });
});
