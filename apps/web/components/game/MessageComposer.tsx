"use client";

import { useEffect, useRef } from "react";
import { ArrowUp } from "lucide-react";

export function MessageComposer({
  value,
  onChange,
  onSend,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  onSend: (value: string) => void;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [value]);

  function submit(event?: React.FormEvent) {
    event?.preventDefault();
    if (!value.trim() || disabled) return;
    onSend(value);
  }

  return (
    <div className="safe-bottom border-t border-line bg-surface px-3 pt-2.5 sm:px-4">
      <form onSubmit={submit} className="flex items-end gap-2">
        <label htmlFor="composer" className="sr-only">
          Message the stranger
        </label>
        <textarea
          id="composer"
          ref={ref}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={280}
          placeholder="Say something…"
          enterKeyHint="send"
          disabled={disabled}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          className="max-h-[120px] min-h-[44px] flex-1 resize-none rounded-[1.1rem] border border-line bg-paper px-4 py-3 text-sm text-ink outline-none placeholder:text-faint focus:border-ink/40 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={disabled || !value.trim()}
          aria-label="Send message"
          className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-paper disabled:opacity-30"
        >
          <ArrowUp size={18} />
        </button>
      </form>
      <div className="composer-hint mt-1.5 hidden justify-between px-1 text-[10px] text-faint sm:flex">
        <span>Enter to send · Shift+Enter for a new line</span>
        <span>{value.length}/280</span>
      </div>
    </div>
  );
}
