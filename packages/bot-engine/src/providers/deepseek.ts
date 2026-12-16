import type { CompletionRequest, LlmProvider } from "./types";

export interface DeepSeekOptions {
  apiKey: string;
  baseUrl?: string;
  model?: string;
  timeoutMs?: number;
  maxTokens?: number;
}

export class DeepSeekProvider implements LlmProvider {
  readonly name = "deepseek";
  private opts: Required<DeepSeekOptions>;

  constructor(opts: DeepSeekOptions) {
    this.opts = {
      apiKey: opts.apiKey,
      baseUrl: opts.baseUrl ?? "https://api.deepseek.com",
      model: opts.model ?? "deepseek-chat",
      timeoutMs: opts.timeoutMs ?? 8000,
      maxTokens: opts.maxTokens ?? 140,
    };
  }

  async complete(request: CompletionRequest): Promise<string> {
    const timeoutMs = request.timeoutMs ?? this.opts.timeoutMs;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${this.opts.baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${this.opts.apiKey}`,
        },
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
        throw new Error(`deepseek ${res.status}: ${(await res.text()).slice(0, 200)}`);
      }
      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const content = data.choices?.[0]?.message?.content?.trim();
      if (!content) throw new Error("deepseek returned an empty completion");
      return content;
    } finally {
      clearTimeout(timer);
    }
  }
}
