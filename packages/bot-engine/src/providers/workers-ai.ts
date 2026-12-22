import type { CompletionRequest, LlmProvider } from "./types";

/** The shape of Cloudflare's Workers AI binding (`env.AI`). */
export interface WorkersAIBinding {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
}

export interface WorkersAIOptions {
  /** Defaults to a fast, cheap Llama 3.1 8B instruct build. */
  model?: string;
  timeoutMs?: number;
  maxTokens?: number;
}

const DEFAULT_MODEL = "@cf/meta/llama-3.1-8b-instruct-fp8-fast";

function readText(output: unknown): string {
  if (typeof output === "string") return output.trim();
  if (output && typeof output === "object") {
    const record = output as { response?: unknown; result?: { response?: unknown }; text?: unknown };
    if (typeof record.response === "string") return record.response.trim();
    if (typeof record.result?.response === "string") return record.result.response.trim();
    if (typeof record.text === "string") return record.text.trim();
  }
  return "";
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Cloudflare Workers AI provider. Uses the `AI` binding, so the deployed game needs
 * no external API key and stays inside Cloudflare's free daily allocation.
 */
export class WorkersAIProvider implements LlmProvider {
  readonly name: string;
  private ai: WorkersAIBinding;
  private model: string;
  private timeoutMs: number;
  private maxTokens: number;

  constructor(ai: WorkersAIBinding, opts: WorkersAIOptions = {}) {
    this.ai = ai;
    this.model = opts.model ?? DEFAULT_MODEL;
    this.name = `workers-ai:${this.model}`;
    this.timeoutMs = opts.timeoutMs ?? 8000;
    this.maxTokens = opts.maxTokens ?? 140;
  }

  async complete(request: CompletionRequest): Promise<string> {
    const timeoutMs = request.timeoutMs ?? this.timeoutMs;
    const output = await withTimeout(
      this.ai.run(this.model, {
        messages: [{ role: "system", content: request.system }, ...request.messages],
        max_tokens: request.maxTokens ?? this.maxTokens,
        temperature: request.temperature ?? 0.95,
        stream: false,
      }),
      timeoutMs,
      this.name,
    );
    const text = readText(output);
    if (!text) throw new Error(`${this.name} returned an empty completion`);
    return text;
  }
}
