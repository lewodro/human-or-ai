export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface CompletionRequest {
  system: string;
  messages: ChatTurn[];
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}

export interface LlmProvider {
  readonly name: string;
  complete(request: CompletionRequest): Promise<string>;
}
