import type { CompletionRequest, LlmProvider } from "./types";

export interface OpenAICompatibleOptions {
  /** label reported in logs/stats, e.g. "openai:gpt-4o-mini" */
  name?: string;
  apiKey?: string;
  baseUrl: string;
  model: string;
  timeoutMs?: number;
  maxTokens?: number;
  headers?: Record<string, string>;
}

/**
 * Generic provider for any OpenAI-style `/chat/completions` endpoint:
 * OpenAI, OpenRouter, Groq, Together, Fireworks, LM Studio, vLLM, etc.
 */
export class OpenAICompatibleProvider implements LlmProvider {
  readonly name: string;
  private opts: Required<Omit<OpenAICompatibleOptions, "apiKey" | "name" | "headers">> & {
    apiKey?: string;
    headers: Record<string, string>;
  };

  constructor(opts: OpenAICompatibleOptions) {
    this.opts = {
      apiKey: opts.apiKey,
      baseUrl: opts.baseUrl,
      model: opts.model,
      timeoutMs: opts.timeoutMs ?? 8000,
      maxTokens: opts.maxTokens ?? 140,
      headers: opts.headers ?? {},
    };
    this.name = opts.name ?? `openai-compatible:${opts.model}`;
  }

  async complete(request: CompletionRequest): Promise<string> {
    const timeoutMs = request.timeoutMs ?? this.opts.timeoutMs;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const base = this.opts.baseUrl.replace(/\/+$/, "");
      const url = base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;
      const headers: Record<string, string> = {
        "content-type": "application/json",
        ...this.opts.headers,
      };
      if (this.opts.apiKey) headers.authorization = `Bearer ${this.opts.apiKey}`;

      const res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: this.opts.model,
          messages: [{ role: "system", content: request.system }, ...request.messages],
          max_tokens: request.maxTokens ?? this.opts.maxTokens,
          temperature: request.temperature ?? 0.95,
          stream: false,
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`${this.name} ${res.status}: ${(await res.text()).slice(0, 200)}`);
      }
      const data = (await res.json()) as {
        choices?: { message?: { content?: unknown } }[];
      };
      let content = data.choices?.[0]?.message?.content;
      if (Array.isArray(content)) {
        content = content
          .map((part) => (typeof part === "string" ? part : (part as { text?: string })?.text ?? ""))
          .join("");
      }
      const text = typeof content === "string" ? content.trim() : "";
      if (!text) throw new Error(`${this.name} returned an empty completion`);
      return text;
    } finally {
      clearTimeout(timer);
    }
  }
}
