// End-to-end check in a real browser (Microsoft Edge, already on Windows —
// nothing is downloaded). Starts its own server with a throwaway database,
// walks through the app as a first-time participant on a phone-sized screen,
// then as two people at once, and inspects each screen for accessibility
// problems, small touch targets and sideways scrolling.
//
//   npm run build && npm run test:e2e
//
// Screenshots are written to docs/screenshots.

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";
import { createApp } from "../../server/app.ts";
import { loadConfig } from "../../server/config.ts";
import { startSimulator } from "../../server/services/simulator.ts";

const require = createRequire(import.meta.url);
const AXE_SOURCE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const SHOTS = path.resolve("docs/screenshots");
const DEMO_PASSWORD = "e2e-demo-password";
const PIN = "135790";
const PHONE = { width: 390, height: 844 };

const results: { name: string; ok: boolean; detail?: string }[] = [];
function check(name: string, ok: boolean, detail = ""): void {
  results.push({ name, ok, detail });
  console.log(`${ok ? "  ✔" : "  ✖"} ${name}${!ok && detail ? `\n      ${detail}` : ""}`);
}
const section = (title: string) => console.log(`\n${title}`);

/** Accessibility, touch-target and overflow inspection of whatever is on screen. */
async function inspect(page: Page, name: string, shot = true): Promise<void> {
  await page.waitForTimeout(350); // let sheets and toasts finish moving
  if (shot) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });

  // Run through the debugger rather than a <script> tag: the app's content
  // security policy (correctly) refuses injected scripts.
  await page.evaluate(AXE_SOURCE);
  // The TypeScript runner wraps named functions in a helper that does not
  // exist inside the page; give it a harmless stand-in.
  await page.evaluate("window.__name ??= (fn) => fn");
  const axe = await page.evaluate(async () => {
    const run = (window as unknown as { axe: { run: (ctx: unknown, opts: unknown) => Promise<{ violations: { id: string; nodes: { target: string[]; failureSummary: string }[] }[] }> } }).axe.run;
    const outcome = await run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
    });
    return outcome.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);
  });
  check(`${name}: no WCAG 2.2 A/AA violations (axe)`, axe.length === 0, axe.join("\n      "));

  const layout = await page.evaluate(() => {
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && style.visibility !== "hidden" && style.opacity !== "0";
    };
    // Only what is actually reachable: inside the open sheet if there is one.
    const scope: ParentNode = document.querySelector("dialog[open]") ?? document;
    const small: string[] = [];
    for (const el of scope.querySelectorAll("button, a[href], input, select, textarea")) {
      if (!visible(el)) continue;
      if (el.closest("dialog:not([open])")) continue;
      // A hidden radio/checkbox is operated through its visible label.
      const target = el instanceof HTMLInputElement && (el.type === "radio" || el.type === "checkbox" || el.type === "file")
        ? (el.closest("label") ?? el)
        : el;
      if (target.classList.contains("sr-only")) continue;
      // Links inside a sentence are exempt from the target-size rule (WCAG 2.5.8).
      if (target.tagName === "A" && target.closest("p") && !target.classList.contains("btn")) continue;
      const r = target.getBoundingClientRect();
      if (r.height < 44 || r.width < 44) {
        small.push(`${target.tagName.toLowerCase()} "${(target.textContent ?? "").trim().slice(0, 30)}" ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
    }
    return {
      small,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  check(`${name}: every control is at least 44×44 px`, layout.small.length === 0, layout.small.join("; "));
  check(`${name}: no sideways scrolling`, layout.overflow <= 0, `overflow ${layout.overflow}px`);
}

async function newPhone(browser: Browser, baseURL: string, errors: string[]): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    baseURL,
    viewport: PHONE,
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    locale: "en-CA",
  });
  const page = await context.newPage();
  page.on("console", (m) => {
    // A refused request is expected in places (wrong PIN, not signed in yet).
    // So is the browser's report of the script this test deliberately tries to inject.
    const expected = m.text().includes("Failed to load resource") || m.text().includes("Content Security Policy");
    if (m.type() === "error" && !expected) errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  return { context, page };
}

async function main(): Promise<void> {
  if (!existsSync(path.resolve("dist/index.html"))) {
    console.error('Build the app first: "npm run build".');
    process.exit(1);
  }
  mkdirSync(SHOTS, { recursive: true });

  const dataDir = mkdtempSync(path.join(tmpdir(), "bif-e2e-"));
  const app = await createApp(
    loadConfig({
      dataDir,
      facilitatorPin: PIN,
      seedDemoPassword: DEMO_PASSWORD,
      seedDemoAccounts: true,
      simulatorEnabled: true,
      simulatorReplySeconds: 1,
      scryptN: 2 ** 17, // the real cost, to see real sign-in latency
      rateLimit: true,
    }),
  );
  const stopSimulator = startSimulator(app.ctx, 500);
  const server = app.express.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const baseURL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const errors: string[] = [];

  try {
    const { context, page } = await newPhone(browser, baseURL, errors);
    page.setDefaultTimeout(10_000);

    // ------------------------------------------------------------------
    section("First visit");
    await page.goto("/activity");
    await page.waitForURL(/\/welcome/);
    check("a protected page sends a signed-out visitor to Welcome", true);
    await page.goto("/");
    await page.waitForURL(/\/welcome$/);
    await page.getByRole("heading", { name: "Borrow It Forward" }).waitFor();
    await inspect(page, "01-welcome");

    const injected = await page
      .addScriptTag({ content: "window.__injected = true" })
      .then(() => page.evaluate("window.__injected === true"))
      .catch(() => false);
    check("the content security policy refuses an injected script", injected === false);

    await page.keyboard.press("Tab");
    const focusRing = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      return el ? getComputedStyle(el).outlineStyle !== "none" && parseFloat(getComputedStyle(el).outlineWidth) >= 2 : false;
    });
    check("keyboard focus is clearly visible", focusRing);

    // ------------------------------------------------------------------
    section("Create an account");
    await page.getByRole("link", { name: "Create an account" }).click();
    await page.getByRole("button", { name: "Create account" }).click();
    await page.getByText("Enter your first name.").waitFor();
    check("empty sign-up shows a message beside each field", (await page.getByRole("alert").count()) >= 4);
    await inspect(page, "02-sign-up-errors");

    await page.getByLabel("First name").fill("Taylor");
    await page.getByLabel("Campus email").fill("taylor@gmail.com");
    await page.getByLabel("Password", { exact: true }).fill("a long enough password");
    await page.getByLabel("General area").selectOption("On campus");
    await page.getByRole("button", { name: "Create account" }).click();
    await page.getByText(/Use your campus email/).waitFor();
    check("a non-campus email is refused, with the reason beside the field", true);
    check("what was typed is kept after an error", (await page.getByLabel("First name").inputValue()) === "Taylor");

    await page.getByLabel("Campus email").fill("taylor@algomau.ca");
    await page.getByRole("button", { name: "Create account" }).click();
    await page.getByRole("heading", { name: /how it works/i }).waitFor();
    await inspect(page, "03-how-it-works");
    await page.getByRole("link", { name: "Start browsing" }).click();

    // ------------------------------------------------------------------
    section("Find an item");
    await page.getByRole("heading", { name: "Browse" }).waitFor();
    await page.getByText("Cordless drill").waitFor();
    await inspect(page, "04-browse");
    check("Browse shows the sample items", (await page.locator(".list-row").count()) === 16);
    check("the Forward tab is present", await page.getByRole("link", { name: "Forward" }).isVisible());

    await page.getByLabel("Search items").fill("zzzz");
    await page.getByRole("heading", { name: "Nothing matches" }).waitFor();
    await inspect(page, "05-browse-no-results");
    await page.getByRole("button", { name: "Clear search and filters" }).click();
    await page.getByText("Two-person tent").waitFor();
    check("clearing a failed search brings every item back", true);

    await page.getByRole("radio", { name: "Tools" }).click();
    await page.getByText("3 items found").waitFor();
    await page.getByLabel("Only show items available now").check();
    await page.getByLabel("Search items").fill("drill");
    await page.getByText("1 item found").waitFor();
    check("search, category and availability filters combine", true);

    // ------------------------------------------------------------------
    section("The list-before-you-borrow rule");
    await page.getByRole("link", { name: /Cordless drill/ }).click();
    await page.getByText("List one item of your own first").waitFor();
    check("no request button is offered before listing", (await page.getByRole("button", { name: "Request to borrow" }).count()) === 0);
    await inspect(page, "06-item-rule");

    await page.getByRole("link", { name: "List an item to borrow" }).click();
    await page.getByRole("heading", { name: "List an item" }).waitFor();
    await page.getByRole("button", { name: "List item" }).click();
    await page.getByText("Give your item a short name.").waitFor();
    check("an empty listing is stopped with messages beside the fields", (await page.getByRole("alert").count()) >= 3);

    await page.getByLabel("What is it?").fill("Bike pump");
    await page.getByLabel("Category").selectOption("other");
    // Leave and come back: the half-written listing is still there.
    await page.goBack();
    await page.getByRole("link", { name: "List an item to borrow" }).click();
    check("a half-written listing survives leaving the screen", (await page.getByLabel("What is it?").inputValue()) === "Bike pump");

    await page.getByLabel("Description").fill("Floor pump with a pressure gauge. Fits both valve types.");
    await page.getByLabel("Pick-up spot").selectOption("Main lobby");
    await page.getByRole("radio", { name: "2 days" }).click();
    await inspect(page, "07-list-item");
    await page.getByRole("button", { name: "List item" }).click();
    await page.getByText("Bike pump is listed. You can borrow now.").waitFor();
    await page.waitForURL(/\/items\/\d+$/);
    await page.getByRole("heading", { name: "Cordless drill" }).waitFor();
    check("after listing, the person is back on the item they wanted", true);

    // ------------------------------------------------------------------
    section("Request, pick up, return");
    const requestButton = page.getByRole("button", { name: "Request to borrow" });
    await requestButton.click();
    await page.getByRole("heading", { name: "Borrow Cordless drill" }).waitFor();
    await inspect(page, "08-request-sheet");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    const focusBack = await page.evaluate(() => document.activeElement?.textContent ?? "");
    check("Escape closes the sheet and focus returns to the button that opened it", focusBack.includes("Request to borrow"));

    await requestButton.click();
    await page.getByLabel(/Note to Daniel/).fill("Putting up two shelves.");
    // A double tap must not create two requests.
    await page.getByRole("button", { name: "Send request" }).dblclick();
    await page.waitForURL(/\/loans\/\d+$/);
    await page.getByText(/Request sent to Daniel|Daniel said yes/).first().waitFor();
    const requestCount = app.ctx.db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM loans l JOIN users u ON u.id = l.borrower_id WHERE u.first_name = 'Taylor'",
    )!.n;
    check("a double tap on Send request creates exactly one request", requestCount === 1, `found ${requestCount}`);
    await inspect(page, "09-request-waiting");

    await page.getByRole("heading", { name: "Daniel said yes" }).waitFor();
    check("the status changes by itself when the owner approves", true);
    await inspect(page, "10-request-approved");

    await page.getByRole("button", { name: "I've picked it up" }).click();
    await page.getByRole("button", { name: "Confirm pick-up" }).click();
    await page.getByText("Choose how the item looks.").waitFor();
    check("pick-up cannot be confirmed without a condition", true);
    await page.getByRole("radio", { name: /Some wear/ }).check();
    await page.getByRole("textbox", { name: /^Note/ }).fill("Small scratch on the handle.");
    await inspect(page, "11-condition-check");
    await page.getByRole("button", { name: "Confirm pick-up" }).click();
    await page.getByRole("heading", { name: "You have the Cordless drill" }).waitFor();
    await inspect(page, "12-on-loan");

    await page.getByRole("button", { name: "I've returned it" }).click();
    await page.getByRole("radio", { name: /Looks good/ }).check();
    await page.getByRole("button", { name: "Mark as returned" }).click();
    await page.getByRole("heading", { name: "Returned and complete" }).waitFor();
    check("borrow completes: requested → approved → picked up → returned → confirmed", true);
    await inspect(page, "13-completed");

    // ------------------------------------------------------------------
    section("Lending: answer a request for my own item");
    await page.goto("/activity?view=lending");
    await page.getByText("Needs your reply").waitFor({ timeout: 15_000 });
    const badge = await page.locator(".tab-badge").first().textContent();
    check("the Activity tab shows a count when something needs me", (badge ?? "").startsWith("1"));
    await inspect(page, "14-activity-lending");

    await page.getByRole("link", { name: /Bike pump/ }).click();
    await page.getByRole("heading", { name: /would like to borrow this/ }).waitFor();
    check("the owner sees the borrower's sharing history before deciding", await page.getByText(/^Shares: /).isVisible());
    await inspect(page, "15-incoming-request");
    await page.getByRole("button", { name: "Approve" }).click();
    await page.getByRole("heading", { name: /You approved/ }).waitFor();
    await page.getByRole("heading", { name: /says your Bike pump is back/ }).waitFor({ timeout: 15_000 });
    await page.getByRole("button", { name: "I have it back" }).click();
    await page.getByRole("radio", { name: /Looks good/ }).check();
    await page.getByRole("button", { name: "Confirm I have it back" }).click();
    await page.getByRole("heading", { name: "Returned and complete" }).waitFor();
    check("lending completes: approve → picked up → handed back → confirmed", true);

    // ------------------------------------------------------------------
    section("Forward (pay-it-forward chain)");
    await page.goto("/forward");
    await page.getByText(/then .* passed it on/).waitFor({ timeout: 15_000 });
    check("the chain shows who my item helped and where the favour went next", await page.getByText("Bike pump helped").isVisible());
    check("the chain shows what was passed to me", await page.getByText(/Cordless drill helped/).isVisible());
    await inspect(page, "16-forward-chain");

    // ------------------------------------------------------------------
    section("Item tag and code");
    await page.goto("/my-items");
    await page.getByRole("link", { name: /Bike pump/ }).click();
    await inspect(page, "17-my-item");
    await page.getByRole("button", { name: "Item tag and QR code" }).click();
    await page.getByRole("img", { name: "QR code for Bike pump" }).waitFor();
    const code = (await page.locator(".tag-code").textContent()) ?? "";
    check("the tag shows a QR code and an 8-character code", /^[2-9A-Z]{4}-[2-9A-Z]{4}$/.test(code), code);
    await inspect(page, "18-item-tag");

    await page.goto("/scan");
    await page.getByRole("heading", { name: "Scan a tag" }).waitFor();
    await page.getByLabel(/type the code/).fill("ZZZZ-9999");
    await page.getByRole("button", { name: "Find item" }).click();
    await page.getByText("That code doesn't match any item.").waitFor();
    check("an unknown code is rejected with a clear message", true);
    await inspect(page, "19-scan");
    await page.getByLabel(/type the code/).fill(code.toLowerCase());
    await page.getByRole("button", { name: "Find item" }).click();
    await page.getByRole("heading", { name: "Bike pump" }).waitFor();
    check("typing the code from the tag opens that item", true);
    await page.goto(`/t/${code.replace("-", "")}`);
    await page.getByRole("heading", { name: "Bike pump" }).waitFor();
    check("the link inside the QR code opens that item", true);

    // ------------------------------------------------------------------
    section("Destructive actions ask first");
    await page.getByRole("button", { name: "Remove this item" }).click();
    await page.getByRole("heading", { name: "Remove Bike pump?" }).waitFor();
    await inspect(page, "20-confirm-remove");
    await page.getByRole("button", { name: "Keep item" }).click();
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    check("removing an item asks for confirmation and can be backed out of", await page.getByRole("heading", { name: "Bike pump" }).isVisible());

    // ------------------------------------------------------------------
    section("Small screens, reduced motion, text size");
    await page.setViewportSize({ width: 320, height: 568 });
    for (const [route, name] of [["/", "browse"], ["/activity", "activity"], ["/my-items", "my-items"], ["/forward", "forward"], ["/profile", "profile"]] as const) {
      await page.goto(route);
      await page.locator("h1").first().waitFor();
      await page.waitForTimeout(300);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check(`${name} fits a 320 px wide screen`, overflow <= 0, `overflow ${overflow}px`);
    }
    await page.screenshot({ path: path.join(SHOTS, "21-profile-320px.png") });
    await page.setViewportSize(PHONE);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const fast = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--slow").trim());
    check("animations are switched off when the device asks for reduced motion", fast === "0ms", fast);
    await page.emulateMedia({ reducedMotion: "no-preference" });

    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await page.getByText("Cordless drill").waitFor();
    await page.waitForTimeout(300);
    const bigText = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check("Browse still fits at 200% text size", bigText <= 0, `overflow ${bigText}px`);
    await page.screenshot({ path: path.join(SHOTS, "22-browse-200-percent-text.png") });

    // ------------------------------------------------------------------
    section("Sign out");
    await page.goto("/profile");
    await page.getByRole("heading", { name: "Taylor" }).waitFor();
    await inspect(page, "23-profile");
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL(/\/welcome/);
    await page.goto("/my-items");
    await page.waitForURL(/\/welcome/);
    check("after signing out, the app is closed again", true);
    await context.close();

    // ------------------------------------------------------------------
    section("Two people at once (Sam borrows from Priya)");
    const priya = await newPhone(browser, baseURL, errors);
    const sam = await newPhone(browser, baseURL, errors);
    priya.page.setDefaultTimeout(15_000);
    sam.page.setDefaultTimeout(15_000);

    const signIn = async (p: Page, email: string) => {
      await p.goto("/sign-in");
      await p.getByLabel("Campus email").fill(email);
      await p.getByLabel("Password", { exact: true }).fill(DEMO_PASSWORD);
      await p.getByRole("button", { name: "Sign in" }).click();
      await p.getByRole("heading", { name: "Browse" }).waitFor();
    };

    await sam.page.goto("/sign-in");
    await sam.page.getByLabel("Campus email").fill("sam@algomau.ca");
    await sam.page.getByLabel("Password", { exact: true }).fill("wrong password");
    await sam.page.getByRole("button", { name: "Sign in" }).click();
    await sam.page.getByText("That email and password don't match.").waitFor();
    check("a wrong password is refused without saying which part was wrong", true);
    await inspect(sam.page, "24-sign-in-error");

    await signIn(sam.page, "sam@algomau.ca");
    await signIn(priya.page, "priya@algomau.ca");

    // Sam has no listing yet: list one, then request Priya's scale.
    await sam.page.goto("/my-items/new");
    await sam.page.getByLabel("What is it?").fill("Extension cord");
    await sam.page.getByLabel("Category").selectOption("other");
    await sam.page.getByLabel("Pick-up spot").selectOption("Student lounge");
    // A photo chosen from the device (here a tiny PNG) is re-encoded and uploaded.
    await sam.page.locator('input[type="file"]').setInputFiles({
      name: "cord.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFklEQVR4nGNkaGDACpiwC48sCQYGBgAzkAEJ9KqDXQAAAABJRU5ErkJggg==",
        "base64",
      ),
    });
    await sam.page.getByRole("img", { name: "Chosen photo" }).waitFor();
    await sam.page.getByRole("button", { name: "List item" }).click();
    await sam.page.getByText(/Extension cord is listed/).waitFor();
    const shown = sam.page.getByRole("img", { name: "Photo of Extension cord" });
    await shown.waitFor();
    await sam.page.waitForFunction(() => {
      const img = document.querySelector<HTMLImageElement>(".thumb-hero img");
      return Boolean(img && img.complete && img.naturalWidth > 0);
    });
    check("a chosen photo is uploaded and shown on the item", true);
    await sam.page.locator('input[type="file"]').count();

    await sam.page.goto("/");
    await sam.page.getByRole("link", { name: /Digital luggage scale/ }).click();
    await sam.page.getByRole("button", { name: "Request to borrow" }).click();
    await sam.page.getByRole("button", { name: "Send request" }).click();
    await sam.page.getByRole("heading", { name: "Request sent to Priya" }).waitFor();
    const loanUrl = sam.page.url();

    // Priya is told without doing anything.
    await priya.page.getByText("Sam would like to borrow your Digital luggage scale").waitFor();
    check("the owner is told about a new request while using the app", true);
    await priya.page.screenshot({ path: path.join(SHOTS, "25-live-update-toast.png") });
    await priya.page.getByRole("link", { name: "View" }).click();
    await priya.page.getByRole("heading", { name: "Sam would like to borrow this" }).waitFor();
    await priya.page.getByRole("button", { name: "Approve" }).click();
    await priya.page.getByRole("heading", { name: /You approved Sam/ }).waitFor();

    await sam.page.getByRole("heading", { name: "Priya said yes" }).waitFor();
    check("the borrower's screen updates when the owner approves", true);

    // A stale screen: Sam cancels in a second tab, then the first tab still shows the pick-up button.
    const samSecondTab = await sam.context.newPage();
    await samSecondTab.goto(loanUrl);
    await samSecondTab.getByRole("button", { name: "Cancel this request" }).click();
    await samSecondTab.getByRole("button", { name: "Cancel request" }).click();
    await samSecondTab.getByRole("heading", { name: "You cancelled this" }).waitFor();
    await priya.page.getByRole("heading", { name: "Sam cancelled this" }).waitFor();
    check("a cancellation reaches the other person", true);
    await samSecondTab.close();

    // Permissions in the interface: Sam cannot reach Priya's edit screen or tag.
    const scaleId = app.ctx.db.get<{ id: number }>("SELECT id FROM items WHERE title = 'Digital luggage scale'")!.id;
    await sam.page.goto(`/items/${scaleId}/edit`);
    await sam.page.getByText("Only the owner can edit this item.").waitFor();
    await sam.page.goto(`/items/${scaleId}/tag`);
    await sam.page.getByText("Only the owner can see this item's tag.").waitFor();
    check("someone else's edit screen and tag are closed to me", true);

    const priyaLoan = app.ctx.db.get<{ id: number }>(
      "SELECT l.id FROM loans l JOIN users u ON u.id = l.borrower_id WHERE u.first_name = 'Priya' LIMIT 1",
    )!.id;
    await sam.page.goto(`/loans/${priyaLoan}`);
    await sam.page.getByText("This request isn't available to you.").waitFor();
    check("someone else's request cannot be opened by guessing its address", true);

    // ------------------------------------------------------------------
    section("Facilitator");
    await sam.page.goto("/facilitator");
    await sam.page.getByLabel("PIN").fill("000000");
    await sam.page.getByRole("button", { name: "Unlock" }).click();
    await sam.page.getByText("That PIN isn't right.").waitFor();
    check("the facilitator page refuses a wrong PIN", true);
    await sam.page.getByLabel("PIN").fill(PIN);
    await sam.page.getByRole("button", { name: "Unlock" }).click();
    await sam.page.getByRole("heading", { name: "Between participants" }).waitFor();
    await inspect(sam.page, "26-facilitator");
    await sam.page.getByRole("radio", { name: "Never" }).click();
    await sam.page.getByText("Saved.").waitFor();
    await sam.page.getByRole("button", { name: "Reset to sample data" }).click();
    await sam.page.getByRole("button", { name: "Reset now" }).click();
    await sam.page.getByText("Sample data restored.").waitFor();
    check("reset restores the sample data", app.ctx.db.get<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE is_sample = 0")!.n === 2);

    // With the chain switched off, a new account has no Forward tab.
    const noChain = await newPhone(browser, baseURL, errors);
    await noChain.page.goto("/sign-up");
    await noChain.page.getByLabel("First name").fill("Jordan");
    await noChain.page.getByLabel("Campus email").fill("jordan@algomau.ca");
    await noChain.page.getByLabel("Password", { exact: true }).fill("a long enough password");
    await noChain.page.getByLabel("General area").selectOption("On campus");
    await noChain.page.getByRole("button", { name: "Create account" }).click();
    await noChain.page.getByRole("link", { name: "Start browsing" }).click();
    await noChain.page.getByRole("heading", { name: "Browse" }).waitFor();
    check("in the no-chain condition there is no Forward tab", (await noChain.page.getByRole("link", { name: "Forward" }).count()) === 0);
    await noChain.page.screenshot({ path: path.join(SHOTS, "27-no-chain-condition.png") });
    await noChain.page.goto("/forward");
    await noChain.page.getByRole("heading", { name: "Browse" }).waitFor();
    check("typing the Forward address does not reveal it either", true);

    check("no errors were logged in the browser console", errors.length === 0, errors.slice(0, 5).join("\n      "));
  } catch (error) {
    // Keep a picture of wherever each open page got stuck.
    mkdirSync("test-artifacts", { recursive: true });
    let n = 0;
    for (const context of browser.contexts()) {
      for (const open of context.pages()) {
        n += 1;
        await open.screenshot({ path: `test-artifacts/failure-${n}.png` }).catch(() => undefined);
        console.log(`      page ${n} was at ${open.url()}`);
      }
    }
    check("the walkthrough ran to the end", false, String(error).slice(0, 600));
  } finally {
    await browser.close();
    stopSimulator();
    await new Promise((resolve) => server.close(resolve));
    app.close();
    rmSync(dataDir, { recursive: true, force: true });
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`);
  process.exit(failed.length === 0 ? 0 : 1);
}

void main();
