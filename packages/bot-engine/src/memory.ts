export interface MemoryLine {
  role: "player" | "partner";
  text: string;
  at: number;
}

/** Plain, structured-clone-friendly representation of a conversation memory. */
export interface ConversationMemoryState {
  facts: string[];
  lines: MemoryLine[];
}

export class ConversationMemory {
  readonly facts: string[];
  private lines: MemoryLine[] = [];

  constructor(facts: string[]) {
    this.facts = facts;
  }

  /** Snapshot that survives JSON / Durable Object RPC boundaries. */
  serialize(): ConversationMemoryState {
    return { facts: [...this.facts], lines: this.lines.map((line) => ({ ...line })) };
  }

  static fromSerialized(state: ConversationMemoryState | undefined): ConversationMemory {
    const memory = new ConversationMemory([...(state?.facts ?? [])]);
    for (const line of state?.lines ?? []) memory.lines.push({ ...line });
    return memory;
  }

  add(role: MemoryLine["role"], text: string, at = Date.now()): void {
    this.lines.push({ role, text, at });
  }

  recent(limit = 10): MemoryLine[] {
    return this.lines.slice(-limit);
  }

  /** Previous partner messages, in order — used to avoid repeating phrasing. */
  partnerLines(): string[] {
    return this.lines.filter((line) => line.role === "partner").map((line) => line.text);
  }

  all(): MemoryLine[] {
    return [...this.lines];
  }

  summary(limit = 10): string {
    const convo = this.recent(limit)
      .map((line) => `${line.role === "player" ? "Stranger" : "You"}: ${line.text}`)
      .join("\n");
    return [
      `Your life facts: ${this.facts.join("; ")}.`,
      convo ? `Recent chat:\n${convo}` : "The chat just started.",
    ].join("\n");
  }
}
