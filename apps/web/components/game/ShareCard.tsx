"use client";

import { useState } from "react";
import type { RevealPayload } from "@hoa/shared";
import { AiCharacter, HumanCharacter } from "@/components/brand/Characters";
import { BrandLogo } from "@/components/brand/Logo";
import { appUrl, resultText, shareResult, xIntentUrl } from "@/lib/share-client";

type Format = "square" | "wide";

const PAPER = "#F5F2EA";
const INK = "#242420";
const MUTED = "#66665F";

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawSplitMark(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "#FFBE98";
  ctx.fillRect(x - r, y - r, r, r * 2);
  ctx.fillStyle = "#B9B4F5";
  ctx.fillRect(x, y - r, r, r * 2);
  ctx.restore();
  ctx.strokeStyle = "rgba(36,36,32,0.3)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}

function drawWordmark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.font = `700 ${size}px "Space Grotesk Variable", "DM Sans Variable", sans-serif`;
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  const oRadius = size * 0.255;
  const human = "human";
  const rai = "rai";
  const wHuman = ctx.measureText(human).width;
  const wRai = ctx.measureText(rai).width;
  ctx.fillText(human, x, y);
  const oX = x + wHuman + oRadius + size * 0.012;
  drawSplitMark(ctx, oX, y - size * 0.27, oRadius);
  const raiX = oX + oRadius + size * 0.045;
  ctx.fillText(rai, raiX, y);
  dot(ctx, raiX + wRai + size * 0.075, y - size * 0.025, size * 0.058, "#E98678");
}

function drawHumanFace(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.lineWidth = Math.max(4, r * 0.045);
  ctx.strokeStyle = INK;
  ctx.fillStyle = "#FFBE98";
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.86, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - 2, cy - r * 0.95);
  ctx.quadraticCurveTo(cx - 10, cy - r * 1.14, cx + 4, cy - r * 1.16);
  ctx.stroke();

  dot(ctx, cx - r * 0.3, cy - r * 0.14, r * 0.07, INK);
  dot(ctx, cx + r * 0.3, cy - r * 0.14, r * 0.07, INK);
  dot(ctx, cx - r * 0.55, cy + r * 0.16, r * 0.085, "rgba(232,144,98,0.5)");
  dot(ctx, cx + r * 0.55, cy + r * 0.16, r * 0.085, "rgba(232,144,98,0.5)");

  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.06, r * 0.3, Math.PI * 0.18, Math.PI * 0.82);
  ctx.stroke();
  ctx.restore();
}

function drawAiFace(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.lineWidth = Math.max(4, r * 0.045);
  ctx.strokeStyle = INK;

  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.8);
  ctx.lineTo(cx, cy - r * 1.1);
  ctx.stroke();
  dot(ctx, cx, cy - r * 1.16, r * 0.08, "#D9EF9C");
  ctx.beginPath();
  ctx.arc(cx, cy - r * 1.16, r * 0.08, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#B9B4F5";
  roundedRect(ctx, cx - r * 0.86, cy - r * 0.8, r * 1.72, r * 1.46, r * 0.36);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = INK;
  roundedRect(ctx, cx - r * 0.48, cy - r * 0.3, r * 0.3, r * 0.34, r * 0.08);
  ctx.fill();
  roundedRect(ctx, cx + r * 0.18, cy - r * 0.3, r * 0.3, r * 0.34, r * 0.08);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx - r * 0.16, cy + r * 0.34);
  ctx.lineTo(cx + r * 0.16, cy + r * 0.34);
  ctx.stroke();
  ctx.restore();
}

export async function downloadCard(reveal: RevealPayload, format: Format): Promise<void> {
  await document.fonts.ready;
  const wide = format === "wide";
  const W = wide ? 1200 : 1080;
  const H = wide ? 630 : 1080;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  const wash = ctx.createRadialGradient(W * 0.84, H * 0.2, 0, W * 0.84, H * 0.2, W * 0.9);
  wash.addColorStop(0, reveal.truth === "bot" ? "rgba(185,180,245,0.5)" : "rgba(255,190,152,0.55)");
  wash.addColorStop(1, "rgba(245,242,234,0)");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = "rgba(36,36,32,0.16)";
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  const pad = wide ? 64 : 72;
  drawWordmark(ctx, pad, wide ? 104 : 124, wide ? 42 : 50);

  const charR = wide ? 108 : 138;
  const charX = W - (wide ? 180 : 220);
  const charY = wide ? H - 190 : H - 280;
  if (reveal.truth === "bot") drawAiFace(ctx, charX, charY, charR);
  else drawHumanFace(ctx, charX, charY, charR);

  ctx.fillStyle = INK;
  ctx.font = `700 ${wide ? 74 : 92}px "Space Grotesk Variable", "DM Sans Variable", sans-serif`;
  ctx.fillText(reveal.truth === "bot" ? "IT WAS AI." : "IT WAS HUMAN.", pad, wide ? 250 : 350);

  ctx.fillStyle = MUTED;
  ctx.font = `500 ${wide ? 27 : 31}px "DM Sans Variable", sans-serif`;
  ctx.fillText(
    `You guessed ${reveal.guess === "ai" ? "AI" : "human"} at ${reveal.confidence}% confidence.`,
    pad,
    wide ? 312 : 430,
  );
  ctx.fillStyle = INK;
  ctx.fillText(reveal.correct ? "You called it." : "You got fooled.", pad, wide ? 354 : 478);

  ctx.fillStyle = MUTED;
  ctx.font = `600 ${wide ? 24 : 27}px "DM Sans Variable", sans-serif`;
  ctx.fillText(
    `${reveal.points >= 0 ? "+" : ""}${reveal.points} points · rating ${reveal.ratingDelta >= 0 ? "+" : ""}${reveal.ratingDelta}`,
    pad,
    wide ? 414 : 548,
  );

  ctx.fillStyle = MUTED;
  ctx.font = `500 ${wide ? 21 : 23}px "DM Sans Variable", sans-serif`;
  ctx.fillText("humanorai.pages.dev", pad, H - (wide ? 52 : 64));
  ctx.textAlign = "right";
  ctx.fillText("can you tell the difference?", W - pad, H - (wide ? 52 : 64));
  ctx.textAlign = "left";

  const link = document.createElement("a");
  link.download = `human-or-ai-${format}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export function ShareCard({ reveal }: { reveal: RevealPayload }) {
  const [toast, setToast] = useState<string | null>(null);

  function flash(message: string) {
    setToast(message);
    setTimeout(() => setToast(null), 1700);
  }

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      flash(label);
    } catch {
      flash("couldn't copy");
    }
  }

  async function save(format: Format) {
    try {
      await downloadCard(reveal, format);
      flash("image saved");
    } catch {
      flash("couldn't save image");
    }
  }

  const url = appUrl();

  return (
    <section id="share-card" className="rounded-[1.75rem] border border-line bg-surface p-5">
      <div className="flex items-center justify-between">
        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">Share the result</div>
        <div className="text-[10px] text-faint">1080² · 1200×630</div>
      </div>

      <div className="mt-3 overflow-hidden rounded-[1.25rem] border border-line bg-paper p-5">
        <div className="flex items-center justify-between gap-2">
          <BrandLogo className="text-xl" />
          <span className="rounded-full border border-line px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">
            {reveal.truth === "bot" ? "AI" : "human"}
          </span>
        </div>
        <div className="mt-6 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="font-display text-2xl font-bold leading-none tracking-tight sm:text-3xl">
              {reveal.correct ? "I called it." : "I got fooled."}
            </div>
            <p className="mt-2 text-xs text-muted">
              I was {reveal.confidence}% sure it was {reveal.guess === "ai" ? "AI" : "human"}.
            </p>
            <p className="text-xs font-semibold">It was {reveal.truth === "bot" ? "AI" : "a human"}.</p>
          </div>
          {reveal.truth === "bot" ? (
            <AiCharacter mood="idle" className="h-16 w-16 shrink-0" animated={false} />
          ) : (
            <HumanCharacter mood="idle" className="h-16 w-16 shrink-0" animated={false} />
          )}
        </div>
        <div className="mt-5 flex items-center justify-between border-t border-line pt-3 text-[10px] text-muted">
          <span>{url.replace(/^https?:\/\//, "")}</span>
          <span>can you tell?</span>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={async () => {
            const result = await shareResult(reveal);
            flash(result === "shared" ? "shared" : result === "copied" ? "text copied" : "sharing unavailable");
          }}
          className="tap rounded-full bg-ink px-4 py-2 text-[12px] font-semibold text-paper"
        >
          Share
        </button>
        <a
          href={xIntentUrl(reveal)}
          target="_blank"
          rel="noreferrer"
          className="tap rounded-full border border-line px-4 py-2 text-[12px] font-medium text-ink hover:bg-surface-2"
        >
          Post on X
        </a>
        <button
          type="button"
          onClick={() => void copy(resultText(reveal), "text copied")}
          className="tap rounded-full border border-line px-4 py-2 text-[12px] font-medium text-ink hover:bg-surface-2"
        >
          Copy text
        </button>
        <button
          type="button"
          onClick={() => void copy(url, "link copied")}
          className="tap rounded-full border border-line px-4 py-2 text-[12px] font-medium text-ink hover:bg-surface-2"
        >
          Copy link
        </button>
        <button
          type="button"
          onClick={() => void save("square")}
          className="tap rounded-full border border-line px-4 py-2 text-[12px] font-medium text-ink hover:bg-surface-2"
        >
          Save square
        </button>
        <button
          type="button"
          onClick={() => void save("wide")}
          className="tap rounded-full border border-line px-4 py-2 text-[12px] font-medium text-ink hover:bg-surface-2"
        >
          Save wide
        </button>
      </div>
      <div className="mt-2 h-4 text-[10px] text-muted" aria-live="polite">
        {toast}
      </div>
    </section>
  );
}
