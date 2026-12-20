"use client";

import { useState } from "react";
import { AiCharacter, HumanCharacter } from "@/components/brand/Characters";
import { BrandLogo } from "@/components/brand/Logo";
import { appUrl, resultText, shareResult, xIntentUrl } from "@/lib/share-client";
import {
  cleanLine,
  isCorrect,
  shareBadge,
  shareLead,
  sharedPath,
  shareVerdict,
  type SharedResult,
} from "@/lib/viral";

type Format = "square" | "wide";

const PAPER = "#F5F2EA";
const SURFACE = "#FBF9F3";
const INK = "#242420";
const MUTED = "#66665F";
const HUMAN = "#FFBE98";
const AI = "#B9B4F5";
const LIME = "#D9EF9C";
const CORAL = "#E98678";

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
  ctx.fillStyle = HUMAN;
  ctx.fillRect(x - r, y - r, r, r * 2);
  ctx.fillStyle = AI;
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
  ctx.textBaseline = "alphabetic";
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
  dot(ctx, raiX + wRai + size * 0.075, y - size * 0.025, size * 0.058, CORAL);
}

function drawHumanFace(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.lineWidth = Math.max(4, r * 0.045);
  ctx.strokeStyle = INK;
  ctx.fillStyle = HUMAN;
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
  dot(ctx, cx, cy - r * 1.16, r * 0.08, LIME);
  ctx.beginPath();
  ctx.arc(cx, cy - r * 1.16, r * 0.08, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = AI;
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

/** Shrink a single line of text to fit `maxWidth`, then ellipsize if it still doesn't fit. */
function fitLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  opts: { family: string; weight: number; px: number; minPx: number; maxWidth: number },
): { text: string; px: number } {
  let px = opts.px;
  const set = () => {
    ctx.font = `${opts.weight} ${px}px ${opts.family}`;
  };
  set();
  while (px > opts.minPx && ctx.measureText(text).width > opts.maxWidth) {
    px -= 1;
    set();
  }
  let fitted = text;
  if (ctx.measureText(fitted).width > opts.maxWidth) {
    while (fitted.length > 1 && ctx.measureText(`${fitted}…`).width > opts.maxWidth) {
      fitted = fitted.slice(0, -1);
    }
    fitted = `${fitted.trimEnd()}…`;
    set();
  }
  return { text: fitted, px };
}

function scoreLine(share: SharedResult): string {
  const bits: string[] = [];
  if (share.points) bits.push(`${share.points > 0 ? "+" : ""}${share.points} points`);
  if (share.streak > 1) bits.push(`${share.streak} streak`);
  if (share.ratingDelta) bits.push(`rating ${share.ratingDelta > 0 ? "+" : ""}${share.ratingDelta}`);
  return bits.join(" · ");
}

export async function downloadCard(share: SharedResult, format: Format): Promise<void> {
  await document.fonts.ready;
  const wide = format === "wide";
  const W = wide ? 1200 : 1080;
  const H = wide ? 630 : 1080;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const display = `"Space Grotesk Variable", "DM Sans Variable", sans-serif`;
  const sans = `"DM Sans Variable", "Space Grotesk Variable", sans-serif`;

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  const wash = ctx.createRadialGradient(W * 0.84, H * 0.2, 0, W * 0.84, H * 0.2, W * 0.9);
  wash.addColorStop(0, share.truth === "ai" ? "rgba(185,180,245,0.5)" : "rgba(255,190,152,0.55)");
  wash.addColorStop(1, "rgba(245,242,234,0)");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = "rgba(36,36,32,0.16)";
  ctx.lineWidth = 2;
  ctx.strokeRect(wide ? 36 : 34, wide ? 36 : 34, W - (wide ? 72 : 68), H - (wide ? 72 : 68));

  const pad = wide ? 64 : 72;
  drawWordmark(ctx, pad, wide ? 104 : 124, wide ? 42 : 50);

  // "CALLED IT" / "GOT FOOLED" pill, top right
  {
    const label = shareBadge(share);
    const fpx = wide ? 16 : 18;
    ctx.font = `700 ${fpx}px ${sans}`;
    const tw = ctx.measureText(label).width;
    const bh = wide ? 34 : 38;
    const bw = tw + (wide ? 42 : 48);
    const bx = W - pad - bw;
    const by = wide ? 76 : 92;
    ctx.fillStyle = isCorrect(share) ? LIME : CORAL;
    roundedRect(ctx, bx, by, bw, bh, bh / 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label, bx + (bw - tw) / 2, by + bh / 2 + 1);
    ctx.textBaseline = "alphabetic";
  }

  // Hook + verdict
  ctx.textAlign = "left";
  ctx.fillStyle = MUTED;
  ctx.font = `500 ${wide ? 28 : 34}px ${sans}`;
  ctx.fillText(shareLead(share), pad, wide ? 210 : 296);

  ctx.fillStyle = INK;
  ctx.font = `700 ${wide ? 78 : 94}px ${display}`;
  ctx.fillText(shareVerdict(share), pad, wide ? 298 : 404);

  // Conversation snippet: last player line (right, dark) + last partner line (left, light)
  const maxBubbleW = wide ? 560 : 610;
  const playerLine = cleanLine(share.playerLine, 48);
  const partnerLine = cleanLine(share.partnerLine, 46);

  if (playerLine) {
    const bubbleH = wide ? 46 : 56;
    const bubbleTop = wide ? 322 : 434;
    const fit = fitLine(ctx, playerLine, {
      family: sans,
      weight: 500,
      px: wide ? 23 : 28,
      minPx: wide ? 16 : 20,
      maxWidth: maxBubbleW - (wide ? 44 : 52),
    });
    const bw = ctx.measureText(fit.text).width + (wide ? 44 : 52);
    const bx = pad + maxBubbleW - bw;
    ctx.fillStyle = INK;
    roundedRect(ctx, bx, bubbleTop, bw, bubbleH, wide ? 22 : 26);
    ctx.fill();
    ctx.fillStyle = PAPER;
    ctx.textBaseline = "middle";
    ctx.fillText(fit.text, bx + (wide ? 22 : 26), bubbleTop + bubbleH / 2 + 1);
    ctx.textBaseline = "alphabetic";
  }

  if (partnerLine) {
    const bubbleH = wide ? 52 : 64;
    const gap = wide ? 8 : 12;
    const playerH = playerLine ? (wide ? 46 : 56) : 0;
    const bubbleTop = (wide ? 322 : 434) + (playerLine ? playerH + gap : 0);
    const fit = fitLine(ctx, partnerLine, {
      family: sans,
      weight: 500,
      px: wide ? 26 : 31,
      minPx: wide ? 18 : 22,
      maxWidth: maxBubbleW - (wide ? 48 : 56),
    });
    const bw = ctx.measureText(fit.text).width + (wide ? 48 : 56);
    ctx.fillStyle = SURFACE;
    ctx.strokeStyle = "rgba(36,36,32,0.14)";
    ctx.lineWidth = 2;
    roundedRect(ctx, pad, bubbleTop, bw, bubbleH, wide ? 22 : 26);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.textBaseline = "middle";
    ctx.fillText(fit.text, pad + (wide ? 24 : 28), bubbleTop + bubbleH / 2 + 1);
    ctx.textBaseline = "alphabetic";
  }

  // Score
  const score = scoreLine(share);
  if (score) {
    ctx.fillStyle = MUTED;
    ctx.font = `500 ${wide ? 20 : 26}px ${sans}`;
    ctx.fillText(score, pad, wide ? 476 : 668);
  }

  // Character
  const charR = wide ? 112 : 132;
  const charX = W - (wide ? 176 : 212);
  const charY = wide ? H - 252 : H - 266;
  if (share.truth === "ai") drawAiFace(ctx, charX, charY, charR);
  else drawHumanFace(ctx, charX, charY, charR);

  // Footer
  ctx.fillStyle = MUTED;
  ctx.font = `500 ${wide ? 21 : 23}px ${sans}`;
  const host = appUrl().replace(/^https?:\/\//, "");
  ctx.fillText(host, pad, H - (wide ? 52 : 64));
  ctx.textAlign = "right";
  ctx.fillText("can you tell?", W - pad, H - (wide ? 52 : 64));
  ctx.textAlign = "left";

  const link = document.createElement("a");
  link.download = `human-or-ai-${format}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export function ShareCard({ share }: { share: SharedResult }) {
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
      await downloadCard(share, format);
      flash("image saved");
    } catch {
      flash("couldn't save image");
    }
  }

  const url = appUrl();
  const host = url.replace(/^https?:\/\//, "");
  const link = sharedPath(share);

  return (
    <section id="share-card" className="rounded-[1.75rem] border border-line bg-surface p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">Share the result</div>
        <a
          href={link}
          target="_blank"
          rel="noreferrer"
          className="text-[10px] font-medium text-muted underline decoration-line underline-offset-2 hover:text-ink"
        >
          open share page ↗
        </a>
      </div>

      <div className="mt-3 overflow-hidden rounded-[1.25rem] border border-line bg-paper">
        <div className="relative p-5">
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full blur-2xl ${
              share.truth === "ai" ? "bg-ai/60" : "bg-human/70"
            }`}
          />
          <div className="relative flex items-center justify-between gap-2">
            <BrandLogo className="text-xl" />
            <span
              className={`rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-on-color ${
                isCorrect(share) ? "bg-lime" : "bg-coral"
              }`}
            >
              {shareBadge(share)}
            </span>
          </div>

          <div className="relative mt-5 grid grid-cols-[1fr_auto] items-end gap-3">
            <div className="min-w-0">
              <p className="text-[11px] text-muted sm:text-xs">{shareLead(share)}</p>
              <div className="mt-1 font-display text-2xl font-bold leading-none tracking-tight sm:text-3xl">
                {shareVerdict(share)}
              </div>
            </div>
            {share.truth === "ai" ? (
              <AiCharacter mood={isCorrect(share) ? "happy" : "surprised"} className="h-16 w-16 shrink-0" animated={false} />
            ) : (
              <HumanCharacter mood={isCorrect(share) ? "happy" : "surprised"} className="h-16 w-16 shrink-0" animated={false} />
            )}
          </div>

          {(share.playerLine || share.partnerLine) && (
            <div className="relative mt-4 flex flex-col gap-1.5">
              {share.playerLine && (
                <div className="ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-ink px-3.5 py-1.5 text-[12px] font-medium leading-snug text-paper">
                  {share.playerLine}
                </div>
              )}
              {share.partnerLine && (
                <div className="mr-auto max-w-[88%] rounded-2xl rounded-bl-md border border-ink/10 bg-surface px-3.5 py-1.5 text-[12px] font-medium leading-snug">
                  <span className="block text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
                    their last message
                  </span>
                  {share.partnerLine}
                </div>
              )}
            </div>
          )}

          <div className="relative mt-4 flex items-center justify-between border-t border-line pt-3 text-[10px] text-muted">
            <span>{host}</span>
            <span>can you tell?</span>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={async () => {
            const result = await shareResult(share);
            if (result === "cancelled") return;
            flash(result === "shared" ? "shared" : result === "copied" ? "text copied" : "sharing unavailable");
          }}
          className="tap rounded-full bg-ink px-4 py-2 text-[12px] font-semibold text-paper"
        >
          Share
        </button>
        <a
          href={xIntentUrl(share)}
          target="_blank"
          rel="noreferrer"
          className="tap rounded-full border border-line px-4 py-2 text-[12px] font-medium text-ink hover:bg-surface-2"
        >
          Post on X
        </a>
        <button
          type="button"
          onClick={() => void copy(resultText(share), "text copied")}
          className="tap rounded-full border border-line px-4 py-2 text-[12px] font-medium text-ink hover:bg-surface-2"
        >
          Copy text
        </button>
        <button
          type="button"
          onClick={() => void copy(`${url}${link}`, "link copied")}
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
