import { chromium, expect, test, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export async function openSession(page: Page, optIn = false) {
  await page.goto("/setup");
  await page.getByRole("radio", { name: optIn ? "Yes, now and then" : "No, keep quiet" }).check();
  await page.getByRole("button", { name: "Continue to the Dashboard" }).click();
  await page.getByRole("navigation", { name: "App", exact: true }).getByRole("link", { name: "Study Session" }).click();
  await expect(page.getByRole("heading", { name: "Ready to study." })).toBeVisible();
}

export async function verifySupport(page: Page) {
  const trigger = page.getByRole("button", { name: "Ask for support" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "What would you like help with right now?" });
  const options = dialog.getByRole("list").getByRole("button");
  const exit = dialog.getByRole("button", { name: "Return to studying" });
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  await expect(page.getByRole("main")).toHaveCount(0);
  await expect(options).toHaveCount(8);
  await page.keyboard.press("Shift+Tab");
  await expect(exit).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(options.first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();

  await trigger.click();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await expect.poll(() => dialog.evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    return bounds.top >= 0 && bounds.bottom <= innerHeight + 1 && element.scrollWidth <= element.clientWidth + 1;
  })).toBe(true);
  await options.last().click();
  await expect(options.last()).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "See support options" }).click();
  const menu = page.getByRole("dialog", { name: "See all support options" });
  await expect(menu.getByRole("list").getByRole("button")).toHaveCount(4);
  await menu.getByRole("button", { name: "Back to support question" }).click();
  await expect(options).toHaveCount(8);
  await exit.click();
  await expect(trigger).toBeFocused();
}

for (const [width, height] of [[1440, 900], [1366, 768], [900, 500], [375, 667], [320, 568]]) {
  test(`session and modal controls at ${width} × ${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await openSession(page);
    await verifySupport(page);
    await page.getByRole("button", { name: "Start studying" }).click();
    await expect(page.getByRole("heading", { name: "Studying." })).toBeVisible();
    await verifySupport(page);
    await page.getByRole("button", { name: "Pause" }).click();
    await expect(page.getByRole("region", { name: "Optional check-in" })).toHaveCount(0);
    await verifySupport(page);
    await page.getByRole("button", { name: "Resume" }).click();
    await page.getByRole("button", { name: "End session" }).click();
    await expect(page.getByRole("heading", { name: "Session ended." })).toBeVisible();
    await verifySupport(page);
    await page.getByRole("button", { name: "Ask for support" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.screenshot({ path: info.outputPath("support-dialog.png"), animations: "disabled" });
    await page.keyboard.press("Escape");
    await page.getByRole("link", { name: "Back to the Dashboard" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    expect(errors).toEqual([]);
  });
}

test("synthetic disclosure holds across landing, setup, session, and preferences", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).not.toContainText("participant 01");
  await page.goto("/setup");
  await expect(page.locator('dl[aria-label="Demo data source"]')).toContainText(/synthetic/i);
  await expect(page.getByText(/No watch is paired/)).toBeVisible();
  await openSession(page);
  await expect(page.getByRole("heading", { name: "Prediction uncertain" })).toBeVisible();
  await expect(page.getByText(/Candidate profile/)).toHaveCount(0);
  await page.getByRole("button", { name: "View research details" }).click();
  const details = page.getByRole("region", { name: "Research details" });
  await expect(details).toContainText(/synthetic/i);
  await expect(details).toContainText("Candidate profile");
  await expect(details).not.toContainText("another student");
  await page.getByRole("link", { name: "Preferences" }).click();
  await page.getByRole("button", { name: "How the estimate works" }).click();
  await expect(page.getByRole("region", { name: "How the estimate works" })).toContainText(/synthetic/i);
});

test("stale selection, loading and missing evidence use the synthetic catalog", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("studysense.demoRecord", JSON.stringify({ participant: 35, date: "2025-01-01" })));
  let releaseCatalog: () => void = () => {};
  const gate = new Promise<void>(resolve => { releaseCatalog = resolve; });
  await page.route("**/api/demo/days", async route => { await gate; await route.continue(); });
  const requests: string[] = [];
  page.on("request", request => { if (request.url().includes("/api/predictions/")) requests.push(request.url()); });
  try {
    await openSession(page);
    await expect(page.getByRole("heading", { name: "Preparing the estimate…" })).toBeVisible();
    await expect(page.locator("body")).not.toContainText("participant 35");
    expect(requests).toEqual([]);
  } finally {
    releaseCatalog();
  }
  const source = page.getByRole("complementary", { name: "Demo data source" });
  await expect(source).toContainText("Synthetic Student 1");
  await source.getByRole("button", { name: "Change demo record" }).click();
  const picker = page.getByRole("region", { name: "Change demo record" });
  const records = picker.getByRole("combobox").first();
  expect(await records.locator("option").evaluateAll(options => options.map(option => (option as HTMLOptionElement).value)))
    .toEqual(["901", "902", "903", "904"]);
  await records.selectOption("904");
  await picker.getByRole("button", { name: /Use this example|Replay this day/ }).click();
  await expect(source).toContainText("Synthetic Student 4");
  await expect(page.getByRole("heading", { name: /can’t be placed in a profile/ })).toBeVisible();
  expect(requests.every(url => /\/predictions\/90[1-4]\//.test(url))).toBe(true);
  await verifySupport(page);
});

test("catalog outage ends loading and leaves support available", async ({ page }) => {
  await page.route("**/api/demo/days", route => route.abort("connectionfailed"));
  await openSession(page);
  await expect(page.getByRole("heading", { name: "No estimate for this session." })).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/participant 01|2025/);
  await page.getByRole("button", { name: "Change demo record" }).click();
  await expect(page.getByRole("region", { name: "Change demo record" })).toContainText(/unavailable/i);
  await verifySupport(page);
});

test("focused check-in stays quiet, and explicit assistance still works", async ({ page }, info) => {
  const events: string[] = [];
  page.on("request", request => { if (request.url().endsWith("/api/events")) events.push(request.url()); });
  await openSession(page, true);
  await page.getByRole("button", { name: "Start studying" }).click();
  await expect(page.getByRole("region", { name: "Optional check-in" })).toHaveCount(0);
  await page.getByRole("button", { name: "Pause" }).click();
  const checkIn = page.getByRole("region", { name: "Optional check-in" });
  await checkIn.getByRole("radio", { name: "Focused. Leave me be." }).check();
  const response = page.waitForResponse(result => result.url().endsWith("/api/response"));
  await checkIn.getByRole("button", { name: "Answer", exact: true }).click();
  expect(await (await response).json()).toEqual({ kind: "silent", reason: "flow" });
  await expect(page.getByText(/will stay quiet for the rest/)).toBeVisible();
  await page.screenshot({ path: info.outputPath("focused-check-in.png"), animations: "disabled" });
  await page.getByRole("button", { name: "Resume" }).click();
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(checkIn).toHaveCount(0);
  await verifySupport(page);
  expect(events).toEqual([]);
});

test("timing preference and refusal persist through the session", async ({ page }) => {
  await openSession(page, true);
  await page.getByRole("link", { name: "Preferences" }).click();
  await page.getByRole("radio", { name: "Only after I end a session" }).check();
  await page.getByRole("radio", { name: "Hide it" }).check();
  await page.getByRole("link", { name: "Study Session" }).click();
  await expect(page.getByRole("heading", { name: "Prediction uncertain" })).toHaveCount(0);
  await page.getByRole("button", { name: "Start studying" }).click();
  await page.getByRole("button", { name: "Pause" }).click();
  const checkIn = page.getByRole("region", { name: "Optional check-in" });
  await expect(checkIn).toHaveCount(0);
  await page.getByRole("button", { name: "End session" }).click();
  await expect(checkIn).toBeVisible();
  await checkIn.getByRole("button", { name: "Skip this question" }).click();
  await expect(checkIn).toHaveCount(0);
  await verifySupport(page);
});

for (const zoom of [2, 4]) {
  test(`native Chromium page zoom ${zoom * 100}%`, async ({ baseURL }, info) => {
    const extension = info.outputPath("zoom-extension");
    await mkdir(extension, { recursive: true });
    await writeFile(path.join(extension, "manifest.json"), JSON.stringify({
      manifest_version: 3, name: "StudySense zoom verification", version: "1.0",
      background: { service_worker: "worker.js" },
    }));
    await writeFile(path.join(extension, "worker.js"), "chrome.runtime.onInstalled.addListener(() => {});");
    const context = await chromium.launchPersistentContext("", {
      baseURL, channel: "chromium", viewport: null, reducedMotion: "reduce",
      executablePath: process.env.DEMO_CHROMIUM_EXECUTABLE,
      args: ["--window-size=1366,768", `--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
    });
    try {
      const page = context.pages()[0];
      await page.goto("/");
      const baseline = await page.evaluate(() => ({ width: innerWidth, ratio: devicePixelRatio }));
      const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");
      // The tabs API sets browser page zoom, which changes CSS viewport and devicePixelRatio.
      const actual = await worker.evaluate(async (factor) => {
        const { tabs } = (globalThis as unknown as { chrome: { tabs: {
          query: (options: { active: boolean; currentWindow: boolean }) => Promise<{ id: number }[]>;
          setZoom: (id: number, zoom: number) => Promise<void>;
          getZoom: (id: number) => Promise<number>;
        } } }).chrome;
        const [tab] = await tabs.query({ active: true, currentWindow: true });
        await tabs.setZoom(tab.id, factor);
        return tabs.getZoom(tab.id);
      }, zoom);
      expect(actual).toBeCloseTo(zoom, 7);
      await expect.poll(() => page.evaluate(() => devicePixelRatio)).toBeCloseTo(baseline.ratio * zoom);
      await openSession(page);
      const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, ratio: devicePixelRatio }));
      expect(Math.abs(viewport.width - baseline.width / zoom)).toBeLessThanOrEqual(1);
      console.log(`Native zoom ${zoom * 100}%: ${viewport.width} × ${viewport.height} CSS pixels, DPR ${viewport.ratio}`);
      await verifySupport(page);
      await page.getByRole("button", { name: "Ask for support" }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByRole("list").getByRole("button")).toHaveCount(8);
      for (const option of await dialog.getByRole("list").getByRole("button").all()) {
        await option.click();
        await expect(option).toHaveAttribute("aria-pressed", "true");
      }
      const exit = dialog.getByRole("button", { name: "Return to studying" });
      await exit.focus();
      await expect(exit).toBeInViewport();
      await page.screenshot({ path: info.outputPath("native-zoom-support.png"), animations: "disabled" });
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Start studying" }).click();
      await page.getByRole("button", { name: "Pause" }).click();
      await page.getByRole("button", { name: "Resume" }).click();
      await page.getByRole("button", { name: "End session" }).click();
      await expect(page.getByRole("heading", { name: "Session ended." })).toBeVisible();
      await verifySupport(page);
    } finally {
      await context.close();
    }
  });
}
