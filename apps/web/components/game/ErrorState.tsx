"use client";

import { Button } from "@/components/ui/Button";

export function ErrorState({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <div className="text-4xl" aria-hidden="true">
        ⚠
      </div>
      <h2 className="mt-3 font-display text-2xl font-bold">That didn&apos;t work.</h2>
      <p className="mt-2 text-sm text-muted">{error ?? "Something broke on the way."}</p>
      <Button onClick={onRetry} className="mt-6">
        Try again
      </Button>
    </div>
  );
}
