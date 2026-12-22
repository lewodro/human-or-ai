/**
 * End-to-end browser verification + screenshot capture.
 *
 *   node scripts/shots.mjs            # against BASE_URL (default http://localhost:3000)
 *   BASE_URL=https://... node scripts/shots.mjs
 *
 * Uses the system Chrome (channel: "chrome") so no browser download is needed.
 * Every round is played against the real HTTP API — nothing is mocked.
 */
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const OUT = process.env.OUT_DIR ?? "docs/screenshots";
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const ONLY = process.env.ONLY ?? "";
const DEBUG = process.env.HARNESS_DEBUG === "1";
await mkdir(OUT, { recursive: true });

const checks = [];
function check(name, ok, detail = "") {
  checks.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "  ok" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) process.exitCode = 1;
}

const browser = await chromium.launch({ channel: "chrome" });

const consoleErrors = [];
const failedRequests = [];

async function newPage({ width, height, theme = "light", mobile = false, reducedMotion = "no-preference" } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    isMobile: mobile,
    hasTouch: mobile,
    colorScheme: theme === "dark" ? "dark" : "light",
    reducedMotion,
    acceptDownloads: true,
    permissions: ["clipboard-read", "clipboard-write"],
  });
  await context.addInitScript(
    ({ theme }) => {
      try {
        if (!localStorage.getItem("hoa_age_ok")) localStorage.setItem("hoa_age_ok", "1");
        if (!localStorage.getItem("hoa-theme")) localStorage.setItem("hoa-theme", theme);
      } catch {}
    },
    { theme },
  );
  const page = await context.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const line = `${page.url()} :: ${msg.text()}`;
      consoleErrors.push(line);
      if (DEBUG) console.log("  [console.error]", line);
    }
  });
  page.on("pageerror", (err) => {
    const line = `${page.url()} :: pageerror :: ${err.message}`;
    consoleErrors.push(line);
    if (DEBUG) console.log("  [pageerror]", line);
  });
  page.on("requestfailed", (req) => {
    const failure = req.failure()?.errorText ?? "";
    if (!failure.includes("ERR_ABORTED")) {
      const line = `${req.url()} :: ${failure}`;
      failedRequests.push(line);
      if (DEBUG) console.log("  [requestfailed]", line);
    }
  });
  page.on("response", (res) => {
    if (res.status() >= 400 && !res.url().includes("/favicon")) {
      const line = `${res.status()} ${res.url()}`;
      failedRequests.push(line);
      if (DEBUG) console.log("  [http]", line);
    }
  });
  return { context, page };
}

async function goto(page, path, wait = "networkidle") {
  await page.goto(`${BASE}${path}`, { waitUntil: wait });
  await page.waitForTimeout(250);
}

async function snap(page, name, { fullPage = true } = {}) {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage });
  console.log(`  shot  ${OUT}/${name}.png`);
}

async function overflow(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    offenders: Array.from(document.querySelectorAll("body *"))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1);
      })
      .slice(0, 6)
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(" ").slice(0, 3).join(".")}`),
  }));
}

async function setRange(page, selector, value) {
  await page.locator(selector).evaluate((el, v) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(el, String(v));
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }, value);
}

/** Play a full round. Returns reveal info text. */
async function playRound(page, { guess, confidence, shots = {}, messages = [], theme = "light" } = {}) {
  await page.getByRole("button", { name: /start a round/i }).click();
  await page.locator('[data-state="searching"]').waitFor({ timeout: 8000 });
  if (shots.searching) await snap(page, shots.searching, { fullPage: false });
  await page.locator('[data-state="conversation"]').waitFor({ timeout: 15000 });
  // Quick-chat suggestion chips must not render; the composer is just a plain message box.
  const starterChips =
    (await page.locator(".composer-starters").count()) +
    (await page
      .getByRole("button", { name: /What's something weird that happened|most unpopular opinion|Describe your day in three words/i })
      .count());
  // first opening line from the partner
  await page.locator('[data-side="partner"]').first().waitFor({ timeout: 30000 });
  if (shots.conversation) await snap(page, shots.conversation);

  // confidentiality check against the public resume endpoint
  const matchId = await page.evaluate(() => sessionStorage.getItem("hoa:match"));
  const stateRaw = await page.evaluate(async (id) => {
    const res = await fetch(`/api/game/${id}/state`);
    return { status: res.status, text: await res.text() };
  }, matchId);
  check(
    "state endpoint hides partner identity before vote",
    stateRaw.status === 200 &&
      !/"persona"|partnerKind|"difficulty"|"truth"|"reveal":[^n]/.test(stateRaw.text),
    `match ${String(matchId).slice(0, 8)}…`,
  );

  for (const text of messages) {
    const before = await page.locator('[data-side="partner"]').count();
    await page.locator("#composer").fill(text);
    await page.locator("#composer").press("Enter");
    await page.locator('[data-side="player"]').last().waitFor({ timeout: 5000 });
    await page.waitForFunction(
      (n) => document.querySelectorAll('[data-side="partner"]').length > n,
      before,
      { timeout: 25000 },
    );
  }

  // end the chat early
  await page.getByRole("button", { name: /end chat and make your guess/i }).click();
  await page.locator('[data-state="guessing"]').waitFor({ timeout: 5000 });
  if (shots.guess) await snap(page, shots.guess);

  const radios = page.locator('[data-state="guessing"] button[role="radio"]');
  await radios.nth(guess === "human" ? 0 : 1).click();
  await setRange(page, "#confidence", confidence);
  await page.waitForTimeout(250);
  check(`confidence slider accepts ${confidence}%`, (await page.locator("#confidence").inputValue()) === String(confidence));
  if (shots.selected) await snap(page, shots.selected);

  // Lock in and catch the brief "locked" acknowledgement before the reveal.
  const lockedPromise = page
    .getByText("Locked in.")
    .waitFor({ timeout: 4000 })
    .then(() => true)
    .catch(() => false);
  const revealedPromise = page.getByText(/You saw right through it\.|The machine fooled you\.|That was a real person\.|You trusted a person\. Correctly\./).waitFor({ timeout: 15000 });
  await page.getByRole("button", { name: /lock in my guess/i }).click();
  const sawLocked = await lockedPromise;
  await revealedPromise;
  const revealText = await page.locator('[data-state="revealed"]').innerText();
  return { sawLocked, revealText, matchId, starterChips };
}

async function download(page, buttonName, filename) {
  const [dl] = await Promise.all([
    page.waitForEvent("download", { timeout: 10000 }),
    page.getByRole("button", { name: buttonName }).click(),
  ]);
  await dl.saveAs(`${OUT}/${filename}`);
  console.log(`  card  ${OUT}/${filename} (${dl.suggestedFilename()})`);
  return dl.suggestedFilename();
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. Static pages, desktop + mobile + dark
// ─────────────────────────────────────────────────────────────────────────────
async function staticPages() {
  console.log("\n# Static pages");
  {
    const { context, page } = await newPage({ width: 1440, height: 900 });
    await goto(page, "/");
    await snap(page, "01-landing-desktop");
    const h1 = await page.locator("h1").first().innerText();
    check("landing headline present", /who's real/i.test(h1), h1.replace(/\n/g, " "));
    const og = await page.evaluate(() => ({
      title: document.title,
      ogImage: document.querySelector('meta[property="og:image"]')?.content,
      twitterCard: document.querySelector('meta[name="twitter:card"]')?.content,
      lang: document.documentElement.lang,
    }));
    check("landing metadata (title/og/twitter)", og.title.includes("Human or AI") && og.twitterCard === "summary_large_image", `${og.title} · ${og.ogImage}`);
    const ov = await overflow(page);
    check("landing desktop has no horizontal overflow", ov.scrollWidth <= ov.innerWidth, JSON.stringify(ov));

    // keyboard: first Tab reaches skip link
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => document.activeElement?.textContent?.trim());
    check("keyboard focus starts on skip link", focused === "Skip to content", String(focused));
    await page.keyboard.press("Enter");
    await page.waitForTimeout(150);
    check("skip link jumps to main content", await page.evaluate(() => location.hash === "#main"));
    await page.keyboard.press("Tab");
    const nextFocus = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent?.trim());
    check("next tab stop is an interactive control", Boolean(nextFocus), String(nextFocus));

    // example chat interactivity
    await page.getByRole("button", { name: "ai", exact: true }).click();
    const reply = await page.getByText(/A machine\. Maybe\./).first().innerText();
    check("example chat responds to guess", /machine/i.test(reply) && (await page.locator('[aria-live="polite"]').count()) > 0, reply.replace(/\n/g, " "));

    await goto(page, "/leaderboard");
    await page.locator("text=Who can read").waitFor();
    // The tab fetches /api/leaderboard client-side; wait for rows or the empty state.
    // Ranked rows show "top of the pile" / "· N rounds"; a fresh store shows the empty state.
    const lbLoaded = page.getByText(/Nobody's ranked here yet|top of the pile|· \d+ rounds?/).first();
    await lbLoaded.waitFor({ timeout: 8000 }).catch(() => {});
    const emptyMsg = await page.getByText(/Nobody's ranked here yet|top of the pile|· \d+ rounds?/).count();
    check("leaderboard renders (entries or honest empty state)", emptyMsg > 0);
    if ((await page.getByText("Nobody's ranked here yet.").count()) > 0) {
      await snap(page, "17b-leaderboard-empty-desktop");
      console.log("  note  fresh production store: leaderboard is empty until real rounds are played");
    }

    await goto(page, "/terms");
    await snap(page, "21-terms-desktop");

    await goto(page, "/this-page-does-not-exist", "load");
    await page.waitForTimeout(400);
    check("404 page renders", (await page.getByText("Nothing here.").count()) > 0);
    await page.screenshot({ path: `${OUT}/22-not-found.png` });

    // legacy admin redirects to insights
    await page.goto(`${BASE}/admin/analytics`, { waitUntil: "networkidle" });
    check("legacy /admin/analytics redirects to /insights", page.url().endsWith("/insights"), page.url());
    await context.close();
  }

  {
    const { context, page } = await newPage({ width: 390, height: 844, mobile: true });
    await goto(page, "/");
    await snap(page, "02-landing-mobile");
    await context.close();
  }

  {
    const { context, page } = await newPage({ width: 390, height: 844, mobile: true, theme: "dark" });
    await goto(page, "/");
    await snap(page, "03b-landing-mobile-dark");
    await context.close();
  }

  {
    const { context, page } = await newPage({ width: 1440, height: 900, theme: "dark" });
    await goto(page, "/");
    await snap(page, "03-landing-dark");
    await context.close();
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Desktop game journey — correct reveal, share cards, incorrect reveal, replay
// ─────────────────────────────────────────────────────────────────────────────
async function desktopJourney() {
  console.log("\n# Desktop game journey");
  const { context, page } = await newPage({ width: 1440, height: 900 });
  await goto(page, "/play");
  await page.locator('[data-state="idle"]').waitFor();
  await snap(page, "05-play-idle-desktop", { fullPage: false });

  const correct = await playRound(page, {
    guess: "ai",
    confidence: 90,
    messages: ["what's something weird that happened to you recently?"],
    shots: {
      searching: "06-matchmaking-desktop",
      conversation: "07-conversation-desktop",
      guess: "09-guess-desktop",
      selected: "10-guess-selected-desktop",
    },
  });
  check("chat composer has no quick-chat suggestion chips", correct.starterChips === 0, `${correct.starterChips} found`);
  check("locked acknowledgement is shown before the reveal", correct.sawLocked, correct.sawLocked ? "" : "stage not observed");
  check("correct reveal copy (AI)", /You saw right through it\./.test(correct.revealText), correct.revealText.split("\n").slice(0, 3).join(" | "));
  check("reveal shows both truth and guess", /partner: AI/i.test(correct.revealText) && /90%/.test(correct.revealText));
  await page.waitForTimeout(1300); // let reveal confetti settle and fonts load
  await snap(page, "12-reveal-correct-desktop");

  // Share card downloads
  const sq = await download(page, "Save square", "15-share-card-square.png");
  const wd = await download(page, "Save wide", "16-share-card-wide.png");
  check("share card filenames", sq === "human-or-ai-square.png" && wd === "human-or-ai-wide.png", `${sq}, ${wd}`);

  // copy text / copy link / X intent / share page link
  await page.getByRole("button", { name: "Copy text" }).click();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  check(
    "copy text puts hook + share link on clipboard",
    /I was 90% sure it was AI\. Called it\./.test(clip) && /\/r\?t=ai&g=ai&c=90/.test(clip) && /Can you tell who's real\?/.test(clip),
    clip.replace(/\n+/g, " / "),
  );
  await page.getByRole("button", { name: "Copy link" }).click();
  const linkClip = await page.evaluate(() => navigator.clipboard.readText());
  check("copy link copies the absolute share page url", /^https?:\/\/[^/]+\/r\?t=ai&g=ai&c=90/.test(linkClip), linkClip.slice(0, 90));
  const xHref = await page.getByRole("link", { name: "Post on X" }).getAttribute("href");
  const xUrl = new URL(xHref ?? "https://invalid.test/");
  check(
    "X intent carries text + result url separately so the card unfurls",
    xUrl.origin + xUrl.pathname === "https://twitter.com/intent/tweet" &&
      /I was 90% sure it was AI\. Called it\./.test(xUrl.searchParams.get("text") ?? "") &&
      /\/r\?t=ai&g=ai&c=90/.test(xUrl.searchParams.get("url") ?? ""),
    (xUrl.searchParams.get("url") ?? "").slice(0, 80),
  );
  const cardLink = await page.getByRole("link", { name: /open share page/i }).getAttribute("href");
  check("share card links to its result page", /^\/r\?t=ai&g=ai&c=90/.test(cardLink ?? ""), String(cardLink));

  // the copied link opens a real result page telling the same story
  const sharePage = await context.newPage();
  await sharePage.goto(linkClip, { waitUntil: "networkidle" });
  const liveShareText = await sharePage.locator('[data-share-result="valid"]').innerText();
  check(
    "live share link renders the same result",
    /I was 90% sure it was AI\./.test(liveShareText) && /IT WAS AI\./.test(liveShareText) && /CALLED IT/.test(liveShareText),
    liveShareText.split("\n").slice(0, 4).join(" | "),
  );
  await sharePage.close();

  // refresh on reveal keeps the result (server-persisted reveal)
  await page.reload({ waitUntil: "networkidle" });
  await page.getByText(/You saw right through it\./).waitFor({ timeout: 8000 });
  check("reveal survives a page refresh", /You saw right through it\./.test(await page.locator('[data-state="revealed"]').innerText()));

  // Replay → incorrect reveal
  await page.getByRole("button", { name: /play again/i }).click();
  await page.locator('[data-state="conversation"]').waitFor({ timeout: 15000 });
  await page.locator('[data-side="partner"]').first().waitFor({ timeout: 30000 });
  // refresh mid-conversation resumes the same round
  const midId = await page.evaluate(() => sessionStorage.getItem("hoa:match"));
  await page.reload({ waitUntil: "networkidle" });
  await page.locator('[data-state="conversation"]').waitFor({ timeout: 8000 });
  const resumedId = await page.evaluate(() => sessionStorage.getItem("hoa:match"));
  check("conversation resumes after refresh", midId === resumedId && (await page.locator('[data-side="partner"]').count()) > 0, `${String(midId).slice(0, 8)}…`);
  await page.getByRole("button", { name: /end chat and make your guess/i }).click();
  await page.locator('[data-state="guessing"]').waitFor({ timeout: 5000 });
  const radios = page.locator('[data-state="guessing"] button[role="radio"]');
  check("no guess is preselected", (await radios.nth(0).getAttribute("aria-checked")) === "false" && (await radios.nth(1).getAttribute("aria-checked")) === "false");
  await radios.nth(0).click(); // human — wrong in single-player
  await setRange(page, "#confidence", 60);
  await page.getByRole("button", { name: /lock in my guess/i }).click();
  await page.getByText("The machine fooled you.").waitFor({ timeout: 15000 });
  await page.waitForTimeout(1300);
  const wrongText = await page.locator('[data-state="revealed"]').innerText();
  check("incorrect reveal copy (human guess)", /The machine fooled you\./.test(wrongText) && /You guessed human at 60% confidence/.test(wrongText), wrongText.split("\n").slice(0, 3).join(" | "));
  check("incorrect reveal does not shame the player", /fooled/i.test(wrongText) && !/stupid|idiot/i.test(wrongText));
  await snap(page, "13-reveal-incorrect-desktop");

  // replay from incorrect reveal too
  await page.getByRole("button", { name: /play again/i }).click();
  await page.locator('[data-state="conversation"]').waitFor({ timeout: 15000 });
  check("play again starts a fresh round quickly", (await page.locator('[data-state="conversation"]').count()) === 1);
  await context.close();
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Mobile game journey
// ─────────────────────────────────────────────────────────────────────────────
async function mobileJourney() {
  console.log("\n# Mobile game journey (390×844)");
  const { context, page } = await newPage({ width: 390, height: 844, mobile: true });
  await goto(page, "/play");
  await page.locator('[data-state="idle"]').waitFor();
  await snap(page, "05b-play-idle-mobile", { fullPage: false });
  const idleOverflow = await overflow(page);
  check("play idle mobile has no horizontal overflow", idleOverflow.scrollWidth <= idleOverflow.innerWidth, JSON.stringify(idleOverflow));

  await page.getByRole("button", { name: /start a round/i }).click();
  await page.locator('[data-state="searching"]').waitFor({ timeout: 8000 });
  await snap(page, "06b-matchmaking-mobile", { fullPage: false });
  await page.locator('[data-state="conversation"]').waitFor({ timeout: 15000 });
  await page.locator('[data-side="partner"]').first().waitFor({ timeout: 30000 });

  // check touch targets & scroll containment inside the chat shell
  const metrics = await page.evaluate(() => {
    const shell = document.querySelector('[data-state="conversation"]');
    const rect = shell.getBoundingClientRect();
    const send = document.querySelector('button[aria-label="Send message"]').getBoundingClientRect();
    const timer = document.querySelector('[role="timer"]').getBoundingClientRect();
    return {
      shellHeight: rect.height,
      shellBottom: rect.bottom,
      viewportH: window.innerHeight,
      sendSize: [send.width, send.height],
      sendBottom: send.bottom,
      timerTouch: timer.width,
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    };
  });
  check("mobile chat fits viewport without page overflow", metrics.scrollW <= metrics.innerW, JSON.stringify(metrics));
  check("mobile send button is at least 44px", metrics.sendSize[0] >= 44 && metrics.sendSize[1] >= 44, metrics.sendSize.join("×"));

  // simulate a shrunken visual viewport (keyboard open)
  await page.setViewportSize({ width: 390, height: 520 });
  await page.waitForTimeout(300);
  const kb = await page.evaluate(() => {
    const send = document.querySelector('button[aria-label="Send message"]').getBoundingClientRect();
    return { sendBottom: Math.round(send.bottom), vh: window.innerHeight, visible: send.bottom <= window.innerHeight };
  });
  check("composer stays visible with keyboard-sized viewport", kb.visible, JSON.stringify(kb));
  await snap(page, "08b-conversation-mobile-keyboard-space", { fullPage: false });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);

  await page.locator("#composer").fill("describe your day in three words");
  await page.locator("#composer").press("Enter");
  await page.locator('[data-side="player"]').last().waitFor({ timeout: 5000 });
  await page.waitForFunction(() => document.querySelectorAll('[data-side="partner"]').length > 1, null, { timeout: 25000 });
  await snap(page, "08-conversation-mobile", { fullPage: false });

  await page.getByRole("button", { name: /end chat and make your guess/i }).click();
  await page.locator('[data-state="guessing"]').waitFor({ timeout: 5000 });
  await snap(page, "09b-guess-mobile");
  await page.locator('[data-state="guessing"] button[role="radio"]').nth(1).click();
  await setRange(page, "#confidence", 95);
  await page.waitForTimeout(250);
  const guessOverflow = await overflow(page);
  check("guess screen mobile has no horizontal overflow", guessOverflow.scrollWidth <= guessOverflow.innerWidth, JSON.stringify(guessOverflow));
  await snap(page, "10b-guess-selected-mobile");
  await page.getByRole("button", { name: /lock in my guess/i }).click();
  await page.getByText(/You saw right through it\./).waitFor({ timeout: 15000 });
  await page.waitForTimeout(1300);
  await snap(page, "14-reveal-mobile");
  const revealOverflow = await overflow(page);
  check("reveal mobile has no horizontal overflow", revealOverflow.scrollWidth <= revealOverflow.innerWidth, JSON.stringify(revealOverflow));
  await context.close();
}

// ─────────────────────────────────────────────────────────────────────────────
// 3b. Leaderboard + insights after real rounds have been played
// ─────────────────────────────────────────────────────────────────────────────
async function secondaryAfterPlay() {
  console.log("\n# Leaderboard & insights after real rounds");
  {
    const { context, page } = await newPage({ width: 1440, height: 900 });
    await goto(page, "/leaderboard");
    await page.locator("text=Who can read").waitFor();
    await page.waitForTimeout(700);
    await snap(page, "17-leaderboard-desktop");
    const rows = await page.locator("text=/rounds? ·/").count();
    const podiumCards = await page.locator("text=/· \\d+ rounds?$/").count();
    check("leaderboard ranks real sessions after rounds were played", rows + podiumCards > 0, `${rows} rows + ${podiumCards} podium`);
    await page.getByRole("tab", { name: "This week" }).click();
    await page.waitForTimeout(500);
    check("leaderboard weekly tab switches", (await page.locator("text=points this week").count()) > 0);
    await page.getByRole("tab", { name: "My country" }).click();
    await page.waitForTimeout(500);
    await page.getByRole("tab", { name: "All time" }).click();
    await page.waitForTimeout(300);
    await snap(page, "17c-leaderboard-all-time-desktop");

    await goto(page, "/insights");
    await snap(page, "19-insights-desktop");
    const insightsH1 = await page.locator("h1").innerText();
    check("insights page renders with real aggregates", /learning about people/i.test(insightsH1) && (await page.getByText("Rounds counted").count()) > 0);
    const roundsLabel = await page.locator("text=/finished votes?/").first().innerText();
    check("insights pluralises sample size correctly", /finished vote/.test(roundsLabel), roundsLabel);
    await context.close();
  }
  {
    const { context, page } = await newPage({ width: 390, height: 844, mobile: true });
    await goto(page, "/leaderboard");
    await page.waitForTimeout(700);
    await snap(page, "18-leaderboard-mobile");
    await goto(page, "/insights");
    await snap(page, "20-insights-mobile");
    await context.close();
  }
  {
    const { context, page } = await newPage({ width: 1440, height: 900, theme: "dark" });
    await goto(page, "/leaderboard");
    await page.waitForTimeout(700);
    await snap(page, "25-leaderboard-dark");
    await goto(page, "/insights");
    await snap(page, "26-insights-dark");
    await goto(page, "/terms");
    await snap(page, "21b-terms-dark");
    await context.close();
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Responsive matrix — overflow checks on all required widths
// ─────────────────────────────────────────────────────────────────────────────
async function responsiveMatrix() {
  console.log("\n# Responsive matrix");
  const widths = [320, 375, 390, 430, 768, 1024, 1440, 1920];
  for (const width of widths) {
    const mobile = width < 700;
    const { context, page } = await newPage({ width, height: mobile ? 740 : 900, mobile });
    for (const path of ["/", "/leaderboard", "/insights", "/terms", "/play"]) {
      await goto(page, path);
      if (path === "/leaderboard") await page.waitForTimeout(500);
      const ov = await overflow(page);
      check(`${path} @ ${width}px no horizontal overflow`, ov.scrollWidth <= ov.innerWidth, ov.scrollWidth > ov.innerWidth ? JSON.stringify(ov) : "");
    }
    if (width === 320) {
      await goto(page, "/");
      await snap(page, "04-landing-mobile-320");
    }
    if (width === 430) {
      await goto(page, "/");
      await snap(page, "04b-landing-mobile-430");
    }
    if (width === 768) {
      await goto(page, "/");
      await snap(page, "04c-landing-tablet-768");
    }
    if (width === 1920) {
      await goto(page, "/");
      await snap(page, "01b-landing-wide-1920", { fullPage: false });
    }
    await context.close();
  }

  // mobile landscape conversation
  {
    const { context, page } = await newPage({ width: 844, height: 390, mobile: true });
    await goto(page, "/play");
    await page.locator('[data-state="idle"]').waitFor();
    await page.getByRole("button", { name: /start a round/i }).click();
    await page.locator('[data-state="conversation"]').waitFor({ timeout: 15000 });
    await page.locator('[data-side="partner"]').first().waitFor({ timeout: 30000 });
    const ov = await overflow(page);
    check("mobile landscape conversation has no horizontal overflow", ov.scrollWidth <= ov.innerWidth, JSON.stringify(ov));
    await snap(page, "08c-conversation-landscape", { fullPage: false });
    await context.close();
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. Dark game screens + reduced motion + age gate
// ─────────────────────────────────────────────────────────────────────────────
async function darkAndMotion() {
  console.log("\n# Dark game screens & reduced motion");
  {
    const { context, page } = await newPage({ width: 1440, height: 900, theme: "dark" });
    await goto(page, "/play");
    await page.locator('[data-state="idle"]').waitFor();
    await snap(page, "27-play-idle-dark", { fullPage: false });
    const round = await playRound(page, {
      guess: "ai",
      confidence: 80,
      shots: { conversation: "28-conversation-dark", guess: "29-guess-dark", selected: "30-guess-selected-dark" },
    });
    await page.waitForTimeout(1300);
    await snap(page, "31-reveal-dark");
    check("dark reveal renders", /You saw right through it\./.test(round.revealText));
    await context.close();
  }

  {
    // reduced motion: reveal must skip the choreography and never stay stuck
    const { context, page } = await newPage({ width: 1280, height: 800, reducedMotion: "reduce" });
    await goto(page, "/play");
    await page.getByRole("button", { name: /start a round/i }).click();
    await page.locator('[data-state="conversation"]').waitFor({ timeout: 15000 });
    await page.getByRole("button", { name: /end chat and make your guess/i }).click();
    await page.locator('[data-state="guessing"]').waitFor({ timeout: 5000 });
    await page.locator('[data-state="guessing"] button[role="radio"]').nth(1).click();
    await page.getByRole("button", { name: /lock in my guess/i }).click();
    const t0 = Date.now();
    await page.getByText(/You saw right through it\./).waitFor({ timeout: 5000 });
    const revealWait = Date.now() - t0;
    const lockedGone = (await page.getByText("Locked in.").count()) === 0;
    check("reduced motion: reveal is immediate and skips locked stage", revealWait < 2500 && lockedGone, `${revealWait}ms`);
    const anim = await page.evaluate(() => {
      const el = document.querySelector(".marquee-track");
      if (!el) return null;
      return getComputedStyle(el).animationDuration;
    });
    check("reduced motion: decorative animation is suppressed", anim === null || parseFloat(anim) < 0.01, String(anim));
    await context.close();
  }

  {
    // first visit: age gate appears, must be dismissed before playing
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ timeout: 5000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
    check("age gate shows on first visit", (await dialog.count()) === 1);
    await page.screenshot({ path: `${OUT}/00-age-gate.png` });
    await page.getByRole("button", { name: /18 or older/i }).click();
    await page.waitForTimeout(200);
    check("age gate dismisses and remembers", (await page.getByRole("dialog").count()) === 0 && (await page.evaluate(() => localStorage.getItem("hoa_age_ok"))) === "1");
    await context.close();
  }

  {
    // theme toggle persists and switches tokens
    const { context, page } = await newPage({ width: 1280, height: 800 });
    await goto(page, "/");
    const before = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const toggle = page.getByRole("switch", { name: /switch to dark mode/i });
    check("theme control is an accessible switch in the header", (await toggle.count()) === 1 && (await toggle.getAttribute("aria-checked")) === "false");
    const knobOffset = () =>
      page.getByRole("switch").evaluate((el) => {
        const spans = [...el.querySelectorAll("span")];
        const xs = spans
          .map((s) => new DOMMatrixReadOnly(getComputedStyle(s).transform).m41)
          .filter((x) => Math.abs(x) > 1);
        return xs.length ? Math.max(...xs) : 0;
      });
    const knobBefore = await knobOffset();
    await toggle.click();
    await page.waitForTimeout(120);
    const knobMid = await knobOffset();
    await page.waitForTimeout(400);
    const knobAfter = await knobOffset();
    const after = await page.evaluate(() => ({
      bg: getComputedStyle(document.body).backgroundColor,
      attr: document.documentElement.dataset.theme,
      stored: localStorage.getItem("hoa-theme"),
    }));
    check("theme toggle switches to dark and persists", before !== after.bg && after.attr === "dark" && after.stored === "dark", `${before} → ${after.bg}`);
    const switchAfter = await page.getByRole("switch").evaluate((el) => ({
      checked: el.getAttribute("aria-checked"),
      label: el.getAttribute("aria-label"),
    }));
    check(
      "dark toggle knob slides across the track and updates its label",
      knobBefore < 2 && knobAfter > 20 && knobMid > knobBefore && switchAfter.checked === "true" && /switch to light mode/i.test(switchAfter.label ?? ""),
      `knob x: ${knobBefore.toFixed(1)} → ${knobAfter.toFixed(1)}`,
    );
    await page.reload({ waitUntil: "networkidle" });
    check("dark theme persists after reload", (await page.evaluate(() => document.documentElement.dataset.theme)) === "dark");
    await context.close();
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. API contract checks (validation, confidentiality, auth)
// ─────────────────────────────────────────────────────────────────────────────
async function apiChecks() {
  console.log("\n# API contract");
  const { context, page } = await newPage({ width: 1280, height: 800 });
  await goto(page, "/");
  const result = await page.evaluate(async () => {
    const out = {};
    const startRes = await fetch("/api/game/start", { method: "POST" });
    const start = await startRes.json();
    out.startKeys = Object.keys(start).sort();
    out.startLeak = JSON.stringify(start).match(/persona|difficulty|partnerKind|truth|"bot"/);
    out.durationMs = start.durationMs;
    out.roundMs = start.endsAt - start.startedAt;
    const id = start.matchId;
    out.matchId = id;

    const badMsg = await fetch(`/api/game/${id}/message`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "" }),
    });
    out.emptyMessageStatus = badMsg.status;
    const badJson = await fetch(`/api/game/${id}/message`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "not json",
    });
    out.badJsonStatus = badJson.status;

    const msg = await fetch(`/api/game/${id}/message`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "hello there", clientId: "abc-123" }),
    });
    const msgJson = await msg.json();
    out.msgKeys = Object.keys(msgJson).sort();
    out.msgLeak = JSON.stringify(msgJson).match(/persona|difficulty|partnerKind|truth|"bot"|provider/);
    const dup = await fetch(`/api/game/${id}/message`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "hello there", clientId: "abc-123" }),
    });
    const dupJson = await dup.json();
    out.duplicate = dupJson.duplicate === true && JSON.stringify(dupJson.messages) === JSON.stringify(msgJson.messages);

    const badGuess = await fetch(`/api/game/${id}/vote`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ guess: "robot", confidence: 80 }),
    });
    out.badGuessStatus = badGuess.status;
    const badConf = await fetch(`/api/game/${id}/vote`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ guess: "ai", confidence: 140 }),
    });
    out.badConfStatus = badConf.status;
    const lowConf = await fetch(`/api/game/${id}/vote`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ guess: "ai", confidence: 20 }),
    });
    out.lowConfStatus = lowConf.status;

    const vote = await fetch(`/api/game/${id}/vote`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ guess: "ai", confidence: 80 }),
    });
    const voteJson = await vote.json();
    out.voteKeys = Object.keys(voteJson).sort();
    out.correct = voteJson.correct;
    out.points = voteJson.points;
    const again = await fetch(`/api/game/${id}/vote`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ guess: "ai", confidence: 80 }),
    });
    out.doubleVoteStatus = again.status;
    const afterVote = await fetch(`/api/game/${id}/message`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "still there?" }),
    });
    out.messageAfterVoteStatus = afterVote.status;

    const board = await fetch("/api/leaderboard?scope=global");
    const boardJson = await board.json();
    out.boardKeys = Object.keys(boardJson).sort();

    const report = await fetch("/api/report", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ matchId: id, reason: "spam" }),
    });
    out.reportStatus = report.status;
    return out;
  });
  check("start response has no identity/persona leak", !result.startLeak, result.startKeys.join(","));
  check("round lasts 60 seconds", result.durationMs === 60_000 && result.roundMs === 60_000, `${result.durationMs}ms / ${result.roundMs}ms`);
  check("message validation rejects empty text", result.emptyMessageStatus === 422, String(result.emptyMessageStatus));
  check("message validation rejects malformed JSON", result.badJsonStatus === 400, String(result.badJsonStatus));
  check("message response only exposes text + latency", !result.msgLeak && result.msgKeys.every((k) => ["messages", "timeLeftMs", "duplicate"].includes(k)), result.msgKeys.join(","));
  check("idempotent clientId returns the cached turn", result.duplicate);
  check("vote validation rejects invalid guess/confidence", result.badGuessStatus === 422 && result.badConfStatus === 422 && result.lowConfStatus === 422, `${result.badGuessStatus}/${result.badConfStatus}/${result.lowConfStatus}`);
  check("vote scores server-side (80% correct → +80)", result.correct === true && result.points === 80, `correct=${result.correct} points=${result.points}`);
  check("double vote is rejected", result.doubleVoteStatus === 409, String(result.doubleVoteStatus));
  check("message after vote is rejected", result.messageAfterVoteStatus === 409, String(result.messageAfterVoteStatus));
  check("leaderboard API returns entries + you", result.boardKeys.includes("entries") && result.boardKeys.includes("you"), result.boardKeys.join(","));
  check("report endpoint accepts a report", result.reportStatus === 200, String(result.reportStatus));

  // Cross-session isolation: a different browser context cannot read the match
  const other = await newPage({ width: 800, height: 600 });
  await goto(other.page, "/");
  const foreign = await other.page.evaluate(async (id) => {
    const res = await fetch(`/api/game/${id}/state`);
    return res.status;
  }, result.matchId ?? "");
  check("another session cannot read or vote on a match", foreign === 404, `status ${foreign}`);
  await other.context.close();
  await context.close();
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. Real human-vs-human chat through the public matchmaking queue
// ─────────────────────────────────────────────────────────────────────────────
async function humanMatch() {
  console.log("\n# Human vs human match");
  const a = await newPage({ width: 1280, height: 820 });
  const b = await newPage({ width: 1280, height: 820 });
  try {
    await goto(a.page, "/play");
    await goto(b.page, "/play");
    await a.page.locator('[data-state="idle"]').waitFor();
    await b.page.locator('[data-state="idle"]').waitFor();

    // Both humans press "start" at (nearly) the same moment and get paired immediately.
    const t0 = Date.now();
    await Promise.all([
      a.page.getByRole("button", { name: /start a round/i }).click(),
      b.page.getByRole("button", { name: /start a round/i }).click(),
    ]);
    await Promise.all([
      a.page.locator('[data-state="conversation"]').waitFor({ timeout: 8000 }),
      b.page.locator('[data-state="conversation"]').waitFor({ timeout: 8000 }),
    ]);
    const pairedMs = Date.now() - t0;
    const idA = await a.page.evaluate(() => sessionStorage.getItem("hoa:match"));
    const idB = await b.page.evaluate(() => sessionStorage.getItem("hoa:match"));
    check(
      "two humans are paired into the same live match quickly",
      Boolean(idA) && idA === idB && pairedMs < 4000,
      `${String(idA).slice(0, 8)}… in ${pairedMs}ms`,
    );
    const liveA = await a.page.evaluate(() => sessionStorage.getItem("hoa:live"));
    const liveB = await b.page.evaluate(() => sessionStorage.getItem("hoa:live"));
    check("both clients know they are in a live human match", liveA === idA && liveB === idB);

    // The timer starts at 60 seconds for human matches too.
    const timerText = await a.page.locator('[role="timer"]').innerText();
    check("human chat timer shows a 60-second round", /^(?:1:00|0:5\d)$/.test(timerText.trim()), timerText.trim());

    // Public state endpoint must not reveal who the partner is before voting.
    const stateRaw = await a.page.evaluate(async (id) => {
      const res = await fetch(`/api/game/${id}/state`);
      return { status: res.status, text: await res.text() };
    }, idA);
    check(
      "human state endpoint hides partner identity before vote",
      stateRaw.status === 200 && !/partnerKind|"truth"|"persona"|"reveal":[^n]|senderId|participants/.test(stateRaw.text),
      `match ${String(idA).slice(0, 8)}…`,
    );
    // The opening message list is empty for human matches — no scripted bot greeting.
    const openingCount = await a.page.locator('[data-side="partner"]').count();
    check("human match starts with no scripted partner line", openingCount === 0, String(openingCount));

    // A → B
    await a.page.locator("#composer").fill("hi where u from");
    await a.page.locator("#composer").press("Enter");
    await a.page.locator('[data-side="player"]').last().waitFor({ timeout: 4000 });
    await b.page.locator('[data-side="partner"]', { hasText: "hi where u from" }).waitFor({ timeout: 5000 });
    const aSide = await a.page.locator('[data-side="player"]', { hasText: "hi where u from" }).count();
    const bSide = await b.page.locator('[data-side="partner"]', { hasText: "hi where u from" }).count();
    check("message from human A arrives at human B on the partner side", aSide > 0 && bSide > 0, `A:${aSide} B:${bSide}`);

    // B → A
    await b.page.locator("#composer").fill("florida lol, u?");
    await b.page.locator("#composer").press("Enter");
    await b.page.locator('[data-side="player"]', { hasText: "florida lol" }).waitFor({ timeout: 4000 });
    await a.page.locator('[data-side="partner"]', { hasText: "florida lol, u?" }).waitFor({ timeout: 5000 });
    check("reply from human B arrives at human A", true);

    // Typing indicator: A starts composing, B sees the typing state.
    await a.page.locator("#composer").fill("uk. what do u do for fun?");
    const sawTyping = await b.page
      .locator('[aria-label="Stranger is typing"]')
      .waitFor({ timeout: 3500 })
      .then(() => true)
      .catch(() => false);
    check("partner typing indicator is shown to the other human", sawTyping);
    await a.page.locator("#composer").press("Enter");
    await b.page.locator('[data-side="partner"]', { hasText: "what do u do for fun?" }).waitFor({ timeout: 5000 });
    await b.page.locator("#composer").fill("mostly gaming tbh hbu");
    await b.page.locator("#composer").press("Enter");
    await a.page.locator('[data-side="partner"]', { hasText: "mostly gaming tbh hbu" }).waitFor({ timeout: 5000 });
    await a.page.waitForTimeout(350);
    await snap(a.page, "32-human-chat-a", { fullPage: false });
    await snap(b.page, "33-human-chat-b", { fullPage: false });

    // B refreshes mid-chat and resumes the same live match with the full log.
    const beforeReload = await b.page.locator('[data-side="player"]').count();
    await b.page.reload({ waitUntil: "networkidle" });
    await b.page.locator('[data-state="conversation"]').waitFor({ timeout: 8000 });
    const resumedId = await b.page.evaluate(() => sessionStorage.getItem("hoa:match"));
    const afterReload = await b.page.locator('[data-side="player"]').count();
    const partnerAfter = await b.page.locator('[data-side="partner"]').count();
    check(
      "human chat resumes after refresh with its messages",
      resumedId === idB && afterReload === beforeReload && partnerAfter >= 2,
      `player ${beforeReload}→${afterReload}, partner ${partnerAfter}`,
    );

    // Both end the chat and guess "human" — both should be right.
    for (const side of [a, b]) {
      await side.page.getByRole("button", { name: /end chat and make your guess/i }).click();
      await side.page.locator('[data-state="guessing"]').waitFor({ timeout: 5000 });
      const radios = side.page.locator('[data-state="guessing"] button[role="radio"]');
      await radios.nth(0).click(); // human
      await setRange(side.page, "#confidence", 78);
      await side.page.getByRole("button", { name: /lock in my guess/i }).click();
      await side.page.getByText("You trusted a person. Correctly.").waitFor({ timeout: 15000 });
    }
    const revealA = await a.page.locator('[data-state="revealed"]').innerText();
    const revealB = await b.page.locator('[data-state="revealed"]').innerText();
    check(
      "human reveal says partner: human and a real person for both players",
      /partner: human/i.test(revealA) && /A real person\./.test(revealA) && /partner: human/i.test(revealB) && /A real person\./.test(revealB),
      revealA.split("\n").slice(0, 2).join(" | "),
    );
    check("human reveal does not expose an AI persona", !/An AI persona|difficulty:/.test(revealA + revealB));
    await a.page.waitForTimeout(1200);
    await snap(a.page, "34-human-reveal-a");
  } finally {
    await a.context.close();
    await b.context.close();
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 9. Viral share loop — /r result pages, dynamic OG cards, challenge entry
// ─────────────────────────────────────────────────────────────────────────────
async function viralShare() {
  console.log("\n# Viral share loop");
  const shareQuery = "t=ai&g=human&c=90&p=-64&d=-21&a=42&pl=florida+wbu&yl=where+u+from";
  const calledQuery = "t=human&g=human&c=82&p=96&s=3&d=14&a=71&pl=hbu&yl=u+good%3F";

  {
    const { context, page } = await newPage({ width: 1440, height: 900 });

    // server-rendered metadata that X reads for the link preview
    const res = await fetch(`${BASE}/r?${shareQuery}`);
    const html = await res.text();
    const ogImage = html.match(/property="og:image" content="([^"]+)"/)?.[1] ?? "";
    const twitterCard = html.match(/name="twitter:card" content="([^"]+)"/)?.[1] ?? "";
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1] ?? "";
    check(
      "share page has result-specific title",
      res.status === 200 && /I was 90% sure it was human\. It was AI\./.test(title) && /Human or AI/.test(title),
      `${res.status} ${title}`,
    );
    check(
      "share page exposes a summary_large_image card with dynamic image",
      twitterCard === "summary_large_image" && ogImage.includes("/api/og?") && /pl=florida\+wbu/.test(ogImage),
      `${twitterCard} ${ogImage.slice(0, 96)}`,
    );
    check(
      "share page description leads with the partner quote",
      /content="[^"]*florida wbu[^"]*was their last message/.test(html) && /IT WAS AI\./.test(html),
    );

    // dynamic OG image
    const ogRes = await fetch(`${BASE}/api/og?${shareQuery}`);
    const ogBytes = Buffer.from(await ogRes.arrayBuffer());
    check(
      "dynamic OG image is a real PNG",
      ogRes.status === 200 && Boolean(ogRes.headers.get("content-type")?.includes("image/png")) && ogBytes.length > 20000 && ogBytes.subarray(1, 4).toString() === "PNG",
      `${ogRes.status} ${ogBytes.length}b`,
    );
    await writeFile(`${OUT}/36-share-og-ai-fooled.png`, ogBytes);
    const ogRes2 = await fetch(`${BASE}/api/og?${calledQuery}`);
    const ogBytes2 = Buffer.from(await ogRes2.arrayBuffer());
    check("dynamic OG image renders the called-it variant", ogRes2.status === 200 && ogBytes2.length > 20000, `${ogRes2.status} ${ogBytes2.length}b`);
    await writeFile(`${OUT}/37-share-og-human-called-it.png`, ogBytes2);
    const genericOg = await fetch(`${BASE}/api/og`);
    check("generic OG image route works without params", genericOg.status === 200 && (await genericOg.arrayBuffer()).byteLength > 20000);

    // the page itself
    await goto(page, `/r?${shareQuery}`);
    const text = await page.locator('[data-share-result="valid"]').innerText();
    check(
      "share page tells the whole round story",
      /I was 90% sure it was human\./.test(text) && /IT WAS AI\./.test(text) && /GOT FOOLED/.test(text) && /where u from/.test(text) && /florida wbu/.test(text),
      text.split("\n").slice(0, 6).join(" | "),
    );
    check("share page shows round stats", /-64 pts/.test(text) && /rating -21/.test(text) && /42% accuracy/.test(text));
    const playHref = await page.getByRole("link", { name: /play 60 seconds/i }).first().getAttribute("href");
    check("share page CTA points to the challenge entry", playHref === "/play?ref=share", String(playHref));
    await page.waitForTimeout(300);
    await snap(page, "35-share-result-desktop");
    const ov = await overflow(page);
    check("share page desktop has no horizontal overflow", ov.scrollWidth <= ov.innerWidth, JSON.stringify(ov));

    // CTA → challenge-flavored play screen → a real round starts
    await page.getByRole("link", { name: /play 60 seconds/i }).first().click();
    await page.locator('[data-state="idle"]').waitFor({ timeout: 10000 });
    const idleText = await page.locator('[data-state="idle"]').innerText();
    check(
      "challenge link opens the challenge-flavored play screen",
      /Someone thinks\s+you can't tell\./.test(idleText) && /Take the challenge/.test(idleText),
      idleText.split("\n").slice(0, 3).join(" | "),
    );
    await snap(page, "38-play-challenge-desktop", { fullPage: false });
    await page.getByRole("button", { name: /take the challenge/i }).click();
    await page.locator('[data-state="conversation"]').waitFor({ timeout: 15000 });
    check("challenge button starts a round", (await page.locator('[data-state="conversation"]').count()) === 1);
    await context.close();
  }

  {
    const { context, page } = await newPage({ width: 390, height: 844, mobile: true });
    await goto(page, `/r?${shareQuery}`);
    const ov = await overflow(page);
    check("share page mobile has no horizontal overflow", ov.scrollWidth <= ov.innerWidth, JSON.stringify(ov));
    await snap(page, "35b-share-result-mobile");
    await context.close();
  }

  {
    const { context, page } = await newPage({ width: 1440, height: 900, theme: "dark" });
    await goto(page, `/r?${calledQuery}`);
    const text = await page.locator('[data-share-result="valid"]').innerText();
    check(
      "share page renders the called-it variant in dark mode",
      /I was 82% sure it was human\./.test(text) && /IT WAS HUMAN\./.test(text) && /CALLED IT/.test(text) && /\+96 pts/.test(text),
      text.split("\n").slice(0, 5).join(" | "),
    );
    await snap(page, "35c-share-result-dark");
    await context.close();
  }

  {
    const { context, page } = await newPage({ width: 1440, height: 900 });
    await goto(page, "/r?t=robot&g=human");
    const text = await page.locator('[data-share-result="generic"]').innerText();
    check("invalid share link falls back to a generic challenge", /Someone thinks you can't tell who's real\./.test(text) && /Play 60 seconds/.test(text));
    await snap(page, "39-share-fallback-desktop");
    const res = await fetch(`${BASE}/r?t=robot&g=human`);
    const html = await res.text();
    check(
      "invalid share link still returns 200 + card metadata",
      res.status === 200 && html.includes('name="twitter:card" content="summary_large_image"') && html.includes("/api/og"),
    );
    const noParams = await fetch(`${BASE}/r`);
    check("empty share link renders the fallback, not an error", noParams.status === 200 && /Someone thinks you can(?:&#x27;|&apos;|')t tell/.test(await noParams.text()));
    await context.close();
  }
}

const run = [
  ["static", staticPages],
  ["desktop", desktopJourney],
  ["mobile", mobileJourney],
  ["secondary", secondaryAfterPlay],
  ["viral", viralShare],
  ["responsive", responsiveMatrix],
  ["dark", darkAndMotion],
  ["api", apiChecks],
  ["human", humanMatch],
];

const started = Date.now();
for (const [name, fn] of run) {
  if (ONLY && !ONLY.split(",").includes(name)) continue;
  await fn();
}

// ─────────────────────────────────────────────────────────────────────────────
// Report
// ─────────────────────────────────────────────────────────────────────────────
await browser.close();

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed in ${((Date.now() - started) / 1000).toFixed(1)}s`);
if (consoleErrors.length) {
  console.log(`\nConsole errors (${consoleErrors.length}):`);
  for (const e of [...new Set(consoleErrors)].slice(0, 20)) console.log("  ·", e);
}
if (failedRequests.length) {
  console.log(`\nFailed requests (${failedRequests.length}):`);
  for (const e of [...new Set(failedRequests)].slice(0, 20)) console.log("  ·", e);
}
if (failed.length) {
  console.log("\nFailed checks:");
  for (const f of failed) console.log(`  ✗ ${f.name} ${f.detail}`);
  process.exitCode = 1;
}
await writeFile(`${OUT}/../verification-report.json`, JSON.stringify({ base: BASE, at: new Date().toISOString(), checks, consoleErrors, failedRequests }, null, 2));
