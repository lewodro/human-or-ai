import { ImageResponse } from "next/og";
import {
  cleanLine,
  isCorrect,
  shareBadge,
  shareLead,
  shareVerdict,
  sharedFromQuery,
  type SharedResult,
} from "@/lib/viral";

export const dynamic = "force-dynamic";

const PAPER = "#F5F2EA";
const SURFACE = "#FBF9F3";
const INK = "#242420";
const MUTED = "#66665F";
const HUMAN = "#FFBE98";
const AI = "#B9B4F5";
const LIME = "#D9EF9C";
const CORAL = "#E98678";

interface FontSet {
  spaceGrotesk: Buffer;
  dmSans: Buffer;
  dmSansBold: Buffer;
}

let fontsPromise: Promise<FontSet> | null = null;

/**
 * The TTFs live in `public/fonts` so they are static assets on every host. On Cloudflare
 * Workers we read them through the ASSETS binding; on a Node host we fetch them from our
 * own origin. (The filesystem is not available inside the Worker bundle.)
 */
async function fetchFont(origin: string, file: string): Promise<Buffer> {
  const url = new URL(`/fonts/${file}`, origin).toString();
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const env = getCloudflareContext().env as { ASSETS?: { fetch(input: Request): Promise<Response> } } | undefined;
    if (env?.ASSETS) {
      const res = await env.ASSETS.fetch(new Request(url));
      if (res.ok) return Buffer.from(await res.arrayBuffer());
    }
  } catch {
    // Not running inside OpenNext/Workers; fall through to a normal HTTP fetch.
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`font ${file}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function loadFonts(origin: string): Promise<FontSet> {
  if (!fontsPromise) {
    fontsPromise = Promise.all([
      fetchFont(origin, "SpaceGrotesk-Bold.ttf"),
      fetchFont(origin, "DMSans-Medium.ttf"),
      fetchFont(origin, "DMSans-Bold.ttf"),
    ]).then(([spaceGrotesk, dmSans, dmSansBold]) => ({ spaceGrotesk, dmSans, dmSansBold }));
    fontsPromise.catch(() => {
      fontsPromise = null;
    });
  }
  return fontsPromise;
}

function Wordmark({ size }: { size: number }) {
  const orb = Math.round(size * 0.53);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        fontFamily: "Space Grotesk",
        fontWeight: 700,
        fontSize: size,
        letterSpacing: -size * 0.055,
        lineHeight: 1,
        color: INK,
      }}
    >
      <span>human</span>
      <span
        style={{
          display: "flex",
          width: orb,
          height: orb,
          margin: `0 ${Math.round(size * 0.055)}px`,
          borderRadius: 999,
          border: "1.5px solid rgba(36,36,32,0.28)",
          background: `linear-gradient(90deg, ${HUMAN} 50%, ${AI} 50%)`,
        }}
      />
      <span>rai</span>
      <span style={{ color: CORAL }}>.</span>
    </div>
  );
}

function AiFace() {
  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: 260,
        height: 310,
      }}
    >
      <div style={{ position: "absolute", top: 2, left: 121, width: 18, height: 18, borderRadius: 999, background: LIME, border: `4px solid ${INK}` }} />
      <div style={{ position: "absolute", top: 18, left: 127, width: 6, height: 46, background: INK, borderRadius: 3 }} />
      <div
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 232,
          height: 184,
          marginTop: 34,
          borderRadius: 46,
          background: AI,
          border: `6px solid ${INK}`,
        }}
      >
        <div style={{ display: "flex", gap: 36 }}>
          <div style={{ width: 38, height: 42, borderRadius: 9, background: INK }} />
          <div style={{ width: 38, height: 42, borderRadius: 9, background: INK }} />
        </div>
        <div style={{ position: "absolute", bottom: 32, left: 93, width: 46, height: 6, borderRadius: 3, background: INK }} />
      </div>
    </div>
  );
}

function HumanFace() {
  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: 260,
        height: 310,
      }}
    >
      <div
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 224,
          height: 252,
          borderRadius: 999,
          background: HUMAN,
          border: `6px solid ${INK}`,
        }}
      >
        <div style={{ position: "absolute", top: 76, left: 56, display: "flex", gap: 62 }}>
          <div style={{ width: 19, height: 19, borderRadius: 999, background: INK }} />
          <div style={{ width: 19, height: 19, borderRadius: 999, background: INK }} />
        </div>
        <div style={{ position: "absolute", top: 104, left: 24, width: 26, height: 26, borderRadius: 999, background: "rgba(232,144,98,0.55)" }} />
        <div style={{ position: "absolute", top: 104, right: 24, width: 26, height: 26, borderRadius: 999, background: "rgba(232,144,98,0.55)" }} />
        <div
          style={{
            position: "absolute",
            top: 116,
            left: 76,
            width: 66,
            height: 42,
            borderBottom: `6px solid ${INK}`,
            borderLeft: `6px solid ${INK}`,
            borderRight: `6px solid ${INK}`,
            borderRadius: "0 0 66px 66px",
          }}
        />
      </div>
    </div>
  );
}

function scoreLine(result: SharedResult): string {
  const bits: string[] = [];
  if (result.points) bits.push(`${result.points > 0 ? "+" : ""}${result.points} points`);
  if (result.streak > 1) bits.push(`${result.streak} streak`);
  if (result.ratingDelta) bits.push(`rating ${result.ratingDelta > 0 ? "+" : ""}${result.ratingDelta}`);
  return bits.join(" · ");
}

function ResultCard({ result, host }: { result: SharedResult; host: string }) {
  const correct = isCorrect(result);
  const wash = result.truth === "ai" ? "rgba(185,180,245,0.62)" : "rgba(255,190,152,0.66)";
  const partnerLine = cleanLine(result.partnerLine, 44);
  const playerLine = cleanLine(result.playerLine, 44);
  const score = scoreLine(result);

  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        width: 1200,
        height: 630,
        background: PAPER,
        color: INK,
        fontFamily: "DM Sans",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: 1200,
          height: 630,
          background: `radial-gradient(circle at 82% 24%, ${wash} 0%, rgba(245,242,234,0) 60%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 28,
          left: 28,
          width: 1144,
          height: 574,
          border: "2px solid rgba(36,36,32,0.16)",
        }}
      />
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          width: 1200,
          height: 630,
          padding: "50px 64px 44px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Wordmark size={40} />
          <div
            style={{
              display: "flex",
              padding: "9px 20px",
              borderRadius: 999,
              background: correct ? LIME : CORAL,
              fontSize: 15,
              fontWeight: 700,
              letterSpacing: 2.4,
              lineHeight: 1,
              color: INK,
            }}
          >
            {shareBadge(result)}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flex: 1,
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", width: 700 }}>
            <div style={{ fontSize: 30, fontWeight: 500, lineHeight: 1.2, color: MUTED }}>{shareLead(result)}</div>
            <div
              style={{
                marginTop: 10,
                fontFamily: "Space Grotesk",
                fontWeight: 700,
                fontSize: 82,
                letterSpacing: -3.2,
                lineHeight: 1,
                color: INK,
              }}
            >
              {shareVerdict(result)}
            </div>

            {(playerLine || partnerLine) && (
              <div style={{ display: "flex", flexDirection: "column", marginTop: 26 }}>
                {playerLine && (
                  <div
                    style={{
                      display: "flex",
                      alignSelf: "flex-end",
                      padding: "10px 20px",
                      borderRadius: 22,
                      borderBottomRightRadius: 8,
                      background: INK,
                      color: PAPER,
                      fontSize: 22,
                      fontWeight: 500,
                      lineHeight: 1.25,
                      maxWidth: 600,
                    }}
                  >
                    {playerLine}
                  </div>
                )}
                {partnerLine && (
                  <div
                    style={{
                      display: "flex",
                      alignSelf: "flex-start",
                      marginTop: playerLine ? 10 : 0,
                      padding: "11px 22px",
                      borderRadius: 22,
                      borderBottomLeftRadius: 8,
                      background: SURFACE,
                      border: "2px solid rgba(36,36,32,0.14)",
                      color: INK,
                      fontSize: 26,
                      fontWeight: 500,
                      lineHeight: 1.25,
                      maxWidth: 610,
                    }}
                  >
                    {partnerLine}
                  </div>
                )}
              </div>
            )}

            {score && <div style={{ marginTop: 20, fontSize: 20, fontWeight: 500, color: MUTED }}>{score}</div>}
          </div>

          <div style={{ display: "flex", marginRight: 6 }}>{result.truth === "ai" ? <AiFace /> : <HumanFace />}</div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 21,
            fontWeight: 500,
            color: MUTED,
          }}
        >
          <span>{host}</span>
          <span style={{ color: INK }}>can you tell who&apos;s real? · 60 seconds</span>
        </div>
      </div>
    </div>
  );
}

function GenericCard({ host }: { host: string }) {
  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        width: 1200,
        height: 630,
        background: PAPER,
        color: INK,
        fontFamily: "DM Sans",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: 1200,
          height: 630,
          background: `radial-gradient(circle at 50% 110%, rgba(185,180,245,0.55) 0%, rgba(245,242,234,0) 55%), radial-gradient(circle at 50% -10%, rgba(255,190,152,0.45) 0%, rgba(245,242,234,0) 50%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 28,
          left: 28,
          width: 1144,
          height: 574,
          border: "2px solid rgba(36,36,32,0.16)",
        }}
      />
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          width: 1200,
          height: 630,
          padding: "52px 64px 44px",
        }}
      >
        <Wordmark size={40} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ fontSize: 28, fontWeight: 500, color: MUTED }}>60 seconds. One anonymous stranger.</div>
          <div
            style={{
              marginTop: 12,
              fontFamily: "Space Grotesk",
              fontWeight: 700,
              fontSize: 98,
              letterSpacing: -4,
              lineHeight: 1,
              color: INK,
            }}
          >
            HUMAN OR AI?
          </div>
          <div style={{ marginTop: 18, fontSize: 28, fontWeight: 500, color: MUTED }}>
            Chat. Then guess who&apos;s real. Can you tell?
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: 1072, fontSize: 21, fontWeight: 500, color: MUTED }}>
          <span>{host}</span>
          <span style={{ display: "flex", gap: 10 }}>
            <span style={{ width: 22, height: 22, borderRadius: 999, background: HUMAN, border: `2px solid ${INK}` }} />
            <span style={{ width: 22, height: 22, borderRadius: 999, background: AI, border: `2px solid ${INK}` }} />
          </span>
        </div>
      </div>
    </div>
  );
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const result = sharedFromQuery(url.searchParams);
  const forwarded = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
  const host = configuredUrl
    ? new URL(configuredUrl).host
    : forwarded || request.headers.get("host") || url.host || "humanorai-game.pages.dev";

  try {
    const fonts = await loadFonts(url.origin);
    const image = new ImageResponse(result ? <ResultCard result={result} host={host} /> : <GenericCard host={host} />, {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Space Grotesk", data: fonts.spaceGrotesk, weight: 700, style: "normal" },
        { name: "DM Sans", data: fonts.dmSans, weight: 500, style: "normal" },
        { name: "DM Sans", data: fonts.dmSansBold, weight: 700, style: "normal" },
      ],
    });
    image.headers.set("Cache-Control", "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800");
    return image;
  } catch (error) {
    console.error("og image failed", error);
    const fallback = new URL("/og.png", request.url);
    return Response.redirect(fallback, 302);
  }
}
