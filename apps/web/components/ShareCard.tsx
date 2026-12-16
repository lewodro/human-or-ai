"use client";

import { useRef, useState } from "react";
import type { RevealPayload } from "@hoa/shared";

export function ShareCard({ reveal }: { reveal: RevealPayload }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(reveal.shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  function download() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1200;
    const H = 630;
    canvas.width = W;
    canvas.height = H;

    ctx.fillStyle = "#07090c";
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "rgba(215,226,234,0.05)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    const glow = ctx.createRadialGradient(260, 40, 0, 260, 40, 760);
    glow.addColorStop(0, "rgba(94,242,160,0.16)");
    glow.addColorStop(1, "rgba(94,242,160,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "#1c2632";
    ctx.strokeRect(36, 36, W - 72, H - 72);

    ctx.fillStyle = "#5ef2a0";
    ctx.font = "600 22px ui-monospace, Menlo, monospace";
    ctx.fillText("> human_or_ai", 72, 104);

    ctx.fillStyle = "#d7e2ea";
    ctx.font = "700 82px ui-monospace, Menlo, monospace";
    ctx.fillText(reveal.truth === "bot" ? "IT WAS AI" : "IT WAS HUMAN", 72, 232);

    ctx.fillStyle = reveal.correct ? "#5ef2a0" : "#ff5d73";
    ctx.font = "600 36px ui-monospace, Menlo, monospace";
    ctx.fillText(reveal.correct ? "i called it." : "i got fooled.", 72, 300);

    ctx.fillStyle = "#7d8b96";
    ctx.font = "24px ui-monospace, Menlo, monospace";
    ctx.fillText(`guess ${reveal.guess.toUpperCase()} @ ${reveal.confidence}% confidence`, 72, 386);
    ctx.fillText(
      `points ${reveal.points >= 0 ? "+" : ""}${reveal.points}   rating ${reveal.ratingDelta >= 0 ? "+" : ""}${reveal.ratingDelta}`,
      72,
      428,
    );

    ctx.fillStyle = "#5ef2a0";
    ctx.font = "20px ui-monospace, Menlo, monospace";
    ctx.fillText("can you tell? → human-or-ai", 72, H - 96);

    const link = document.createElement("a");
    link.download = "human-or-ai.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  return (
    <div className="panel p-5">
      <div className="label mb-3">share card</div>
      <div className="rounded-md border border-line bg-ink p-4">
        <div className="text-xs text-neon">&gt; human_or_ai</div>
        <div className="mt-3 text-2xl font-bold tracking-tight">
          {reveal.truth === "bot" ? "IT WAS AI" : "IT WAS HUMAN"}
        </div>
        <div className={`text-sm ${reveal.correct ? "text-neon" : "text-danger"}`}>
          {reveal.correct ? "i called it." : "i got fooled."}
        </div>
        <div className="mt-3 text-[11px] text-muted">
          guess {reveal.guess} @ {reveal.confidence}% · {reveal.points >= 0 ? "+" : ""}
          {reveal.points} pts
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn btn-ghost text-xs" onClick={() => void copy()}>
          {copied ? "copied" : "copy text"}
        </button>
        <button className="btn btn-ghost text-xs" onClick={download}>
          download png
        </button>
      </div>
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
