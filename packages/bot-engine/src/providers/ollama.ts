import type { CompletionRequest, LlmProvider } from "./types";

export interface OllamaOptions {
  baseUrl?: string;
  model?: string;
  timeoutMs?: number;
  maxTokens?: number;
}

export class OllamaProvider implements LlmProvider {
  readonly name = "ollama";
  private opts: Required<OllamaOptions>;

  constructor(opts: OllamaOptions = {}) {
    this.opts = {
      baseUrl: opts.baseUrl ?? "http://localhost:11434",
      model: opts.model ?? "llama3.1",
      timeoutMs: opts.timeoutMs ?? 15000,
      maxTokens: opts.maxTokens ?? 140,
    };
  }

  async complete(request: CompletionRequest): Promise<string> {
    const timeoutMs = request.timeoutMs ?? this.opts.timeoutMs;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${this.opts.baseUrl.replace(/\/$/, "")}/api/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          model: this.opts.model,
          stream: false,
          options: {
            temperature: request.temperature ?? 0.95,
            num_predict: request.maxTokens ?? this.opts.maxTokens,
          },
          messages: [{ role: "system", content: request.system }, ...request.messages],
        }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`ollama ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const data = (await res.json()) as { message?: { content?: string } };
      const content = data.message?.content?.trim();
      if (!content) throw new Error("ollama returned an empty completion");
      return content;
    } finally {
      clearTimeout(timer);
    }
  }
}
