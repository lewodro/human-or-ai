import { describe, expect, it } from "vitest";
import { WorkersAIProvider, type WorkersAIBinding } from "../src/providers/workers-ai";

describe("WorkersAIProvider", () => {
  it("passes the system prompt and conversation to the binding", async () => {
    const calls: { model: string; input: Record<string, unknown> }[] = [];
    const ai: WorkersAIBinding = {
      async run(model, input) {
        calls.push({ model, input });
        return { response: "  florida wbu  " };
      },
    };
    const provider = new WorkersAIProvider(ai, { model: "@cf/test/model", maxTokens: 64 });
    const text = await provider.complete({
      system: "You are a person",
      messages: [
        { role: "user", content: "where u from" },
        { role: "assistant", content: "texas" },
        { role: "user", content: "nice, wbu" },
      ],
      temperature: 0.9,
    });

    expect(text).toBe("florida wbu");
    expect(calls).toHaveLength(1);
    expect(calls[0].model).toBe("@cf/test/model");
    const input = calls[0].input as { messages: { role: string; content: string }[]; max_tokens: number };
    expect(input.messages[0]).toEqual({ role: "system", content: "You are a person" });
    expect(input.messages).toHaveLength(4);
    expect(input.max_tokens).toBe(64);
  });

  it("accepts plain-string and result-wrapped output, and rejects empty output", async () => {
    const plain = new WorkersAIProvider({ run: async () => "hey" });
    await expect(plain.complete({ system: "s", messages: [] })).resolves.toBe("hey");

    const wrapped = new WorkersAIProvider({ run: async () => ({ result: { response: "yo" } }) });
    await expect(wrapped.complete({ system: "s", messages: [] })).resolves.toBe("yo");

    const empty = new WorkersAIProvider({ run: async () => ({ response: "   " }) });
    await expect(empty.complete({ system: "s", messages: [] })).rejects.toThrow(/empty completion/);
  });

  it("times out instead of hanging a round", async () => {
    const provider = new WorkersAIProvider({ run: () => new Promise(() => {}) }, { timeoutMs: 25 });
    await expect(provider.complete({ system: "s", messages: [] })).rejects.toThrow(/timed out/);
  });
});
