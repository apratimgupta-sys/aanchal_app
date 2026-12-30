import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { todayIST } from "../../src/domain/ledger";
const credentials: Record<string, string> | null = process.env
  .RMC_CREDENTIALS_FILE
  ? JSON.parse(readFileSync(process.env.RMC_CREDENTIALS_FILE, "utf8"))
  : null;
const localSetupFixture =
  process.env.RMC_TEST_LOCAL === "1" &&
  !!process.env.RMC_TEST_URL &&
  ["localhost", "127.0.0.1"].includes(
    new URL(process.env.RMC_TEST_URL).hostname,
  );
const testOfficeAccount = `anchal${Number(
  process.env.RMC_TEST_OFFICE ?? (process.env.RMC_TEST_URL ? 6 : 1),
)}`;
function credentialFor(user: string) {
  const credential = credentials?.[user] ?? process.env.RMC_TEST_PASSWORD;
  if (!credential)
    throw new Error(
      "Browser tests require RMC_CREDENTIALS_FILE or RMC_TEST_PASSWORD; no test credential is configured.",
    );
  return credential;
}
// The opening balances: 12 empty boxes, a review, then the one permanent save.
async function saveOpeningBalances(page: import("@playwright/test").Page, startDate?: string) {
  if (startDate) await page.getByLabel(/^First reporting day/).fill(startDate);
  const boxes = page.getByRole("table").getByRole("textbox");
  await expect(boxes).toHaveCount(12);
  for (const box of await boxes.all()) await box.fill("0");
  await page.getByRole("button", { name: "Review numbers", exact: true }).click();
  await page.getByRole("button", { name: "Save permanently", exact: true }).click();
}
async function signIn(page: import("@playwright/test").Page, user: string) {
  await page.goto("/anchal/");
  await page.getByLabel("Username", { exact: true }).fill(user);
  await page
    .getByLabel("Password", { exact: true })
    .fill(credentialFor(user));
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Sign out", exact: true }),
  ).toBeVisible({ timeout: 30_000 });
  if (
    user.startsWith("anchal") &&
    (await page
      .getByRole("heading", { name: "Set opening balances", exact: true })
      .isVisible())
  ) {
    if (!localSetupFixture)
      test.skip(
        true,
        "Office setup is absent; baseline writes are disabled outside the explicit local fixture",
      );
    const startDate = new Date(`${todayIST()}T00:00:00Z`);
    startDate.setUTCDate(startDate.getUTCDate() - 5);
    await saveOpeningBalances(page, startDate.toISOString().slice(0, 10));
  }
}
async function accessible(page: import("@playwright/test").Page) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(
    result.violations.map((v) => ({
      id: v.id,
      targets: v.nodes.map((n) => n.target),
    })),
  ).toEqual([]);
}
// Selects by element, not by class, so it keeps watching a screen after its
// stylesheet classes are gone. A checkbox or radio is tapped through its label,
// so the label is what gets measured. No exclusions: the shell's icon buttons
// are 44px, so every button is held to the same bar.
async function touchTargets(page: import("@playwright/test").Page) {
  const undersized = await page
    .locator(
      "button:not(:disabled), input:not([type=hidden]), select, textarea, summary",
    )
    .evaluateAll((elements) =>
      elements
        .map((el) => ({
          el,
          target:
            el instanceof HTMLInputElement && ["checkbox", "radio"].includes(el.type)
              ? (el.closest("label") ?? el)
              : el,
        }))
        .filter(({ target }) => {
          const r = target.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44);
        })
        .map(({ el, target }) => ({
          tag: el.tagName,
          name: el.textContent?.trim(),
          width: target.getBoundingClientRect().width,
          height: target.getBoundingClientRect().height,
        })),
    );
  expect(undersized).toEqual([]);
}
async function noPageOverflow(page: import("@playwright/test").Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}
test("login: keyboard access, colour contrast and four responsive modes", async ({
  page,
}) => {
  await page.route("**/v1/api/anchal/session", (route) =>
    route.fulfill({
      status: 401,
      json: { code: "UNAUTHENTICATED", message: "Sign in required" },
    }),
  );
  await page.goto("/anchal/");
  await expect(page.getByLabel("Username", { exact: true })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to main content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
  await page.getByLabel("Username", { exact: true }).focus();
  expect(
    await page
      .getByLabel("Username", { exact: true })
      .evaluate((el) => getComputedStyle(el).outlineStyle),
  ).not.toBe("none");
  await page.locator("body").click({ position: { x: 1, y: 1 } });
  for (const width of [390, 1100, 1500, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await noPageOverflow(page);
    await touchTargets(page);
    await accessible(page);
    await page.screenshot({
      path: `test-results/login-${width}.png`,
      fullPage: true,
    });
  }
});
// The daily entry on made-up figures, so it needs no account: contrast, touch targets and fit, in both languages.
for (const lang of ["en", "hi"]) {
  test(`commissioner dashboard in ${lang}: accessible and within the page at every width`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("rmc-language", l), lang);
    await page.route("**/v1/api/anchal/**", (route) => {
      const url = new URL(route.request().url());
      const day = todayIST();
      if (url.pathname.endsWith("/session"))
        return route.fulfill({ json: { userId: "u", username: "commissioner", role: "commissioner", officeId: null, expiresAt: Date.now() + 3_600_000 } });
      if (url.pathname.endsWith("/field-visits/summary"))
        return route.fulfill({ json: { visits: 6, officers: 2, services: [], wards: [{ ward: 1, visits: 1 }, { ward: 2, visits: 2 }, { ward: 3, visits: 3 }] } });
      if (url.pathname.endsWith("/dashboard/services"))
        return route.fulfill({ json: { rows: [{ serviceId: 1, received: 1240, completed: 980, pending: 412, disposalPct: 79, amountPaise: 1_28_00_000 }] } });
      if (url.pathname.endsWith("/dashboard/days"))
        return route.fulfill({ json: { rows: [{ date: day, received: 40, completed: 31, amountPaise: 1_28_00_000 }] } });
      return route.fulfill({
        json: {
          rows: [{ officeId: 1, received: 1240, completed: 980, slaWithinTime: 0, pending: 412, disposalPct: 79, slaPct: null, amountPaise: 1_28_00_000, complaintsPending: 0, fieldPending: 0, workDone: 0, submitted: 1, expected: 1, configured: true, reviewReasons: [] }],
          updatedAt: new Date().toISOString(),
        },
      });
    });
    await page.goto("/anchal/");
    await expect(page.locator('[data-ward="3"]')).toBeVisible();
    await expect(page.locator("[data-pending-bar]").first()).toBeVisible();
    for (const width of [390, 820, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await noPageOverflow(page);
      await touchTargets(page);
      await accessible(page);
    }
  });
  test(`field visit register in ${lang}: accessible and within the page at every width`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("rmc-language", l), lang);
    const visit = (id: string, over = {}) => ({
      id, visitDate: "2026-11-28", visitTime: "10:59", officeId: 2, ward: 8, serviceId: 10,
      gps: { latitude: 23.37784, longitude: 85.3237, accuracyMetres: 40, capturedAt: "2026-11-28T05:29:00.000Z" },
      issueAction: "7 dogs were found unfit to neuter.", details: { street: "Doranda" }, officerId: "o1",
      officerName: "A. Kumar", officerDesignation: "Junior Engineer", receivedAt: "2026-11-28T05:30:00.000Z",
      voidedAt: null, voidReason: null, ...over,
    });
    await page.route("**/v1/api/anchal/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/session"))
        return route.fulfill({ json: { userId: "u", username: "commissioner", role: "commissioner", officeId: null, expiresAt: Date.now() + 3_600_000 } });
      if (path.endsWith("/officers")) return route.fulfill({ json: [] });
      return route.fulfill({
        json: { rows: [visit("a"), visit("b", { gps: null, voidedAt: "2026-11-29T05:00:00.000Z", voidReason: "Filed against the wrong ward" })], total: 120 },
      });
    });
    await page.goto("/anchal/commissioner/visits");
    await page.getByTestId("visit-a").getByRole("button").click();
    await expect(page.getByRole("dialog")).toBeInViewport();
    for (const width of [390, 820, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await noPageOverflow(page);
      await touchTargets(page);
      await accessible(page);
      const cut = await page.locator("[data-scroll-x]").evaluate((node) => node.scrollWidth - node.clientWidth);
      expect(cut, `register table cut off at ${width}`).toBe(0);
    }
  });
  test(`engineering works in ${lang}: accessible and within the page at every width`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("rmc-language", l), lang);
    const work = (no: number, over: object = {}) => ({
      no, name: `Construction of paver block road and RCC drain in ward ${no}`, contractor: "Asha Construction and Research Pvt. Ltd.", head: "15TH FC",
      wards: [50, 51, 53], cityWide: false, stage: "progress", remark: "60% Work Completed. Rest work in progress.", physical: 60, approvalNo: "239",
      approvalDates: ["2024-03-16"], approved: 22_662_220, agreementDate: "2025-01-15", agreement: 10_840_890, duration: "270 Days", due: "2025-10-14",
      spent: 11_655_533.94, ...over,
    });
    await page.route("**/v1/api/anchal/**", (route) =>
      route.fulfill({
        json: new URL(route.request().url()).pathname.endsWith("/session")
          ? { userId: "u", username: "commissioner", role: "commissioner", officeId: null, expiresAt: Date.now() + 3_600_000 }
          : [work(1), work(2, { stage: "completed" }), work(3, { stage: "held" }), work(4, { stage: "cancelled" }), work(5, { stage: "tender", contractor: null, agreement: null, due: null, spent: 0 }), ...Array.from({ length: 50 }, (_, i) => work(i + 6))],
      }),
    );
    await page.goto("/anchal/commissioner/engineering");
    await page.getByTestId("work-3").getByRole("button").click();
    await expect(page.locator("#work-3-details")).toBeVisible();
    for (const width of [390, 820, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await noPageOverflow(page);
      await touchTargets(page);
      await accessible(page);
      const cut = await page.locator("[data-scroll-x]").evaluate((node) => node.scrollWidth - node.clientWidth);
      expect(cut, `works table cut off at ${width}`).toBe(0);
    }
  });
  test(`record a visit in ${lang}: accessible and within the page at every width`, async ({ page, context }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 23.3441, longitude: 85.3096 });
    await page.addInitScript((l) => localStorage.setItem("rmc-language", l), lang);
    const officer = { id: "o1", username: "je.kadru", name: "A. Kumar", designation: "Junior Engineer", homeOfficeId: 3, active: true };
    await page.route("**/v1/api/anchal/**", (route) =>
      route.fulfill({ json: { userId: "o1", username: "je.kadru", role: "officer", officeId: null, expiresAt: Date.now() + 3_600_000, officer } }),
    );
    await page.goto("/anchal/officer/visit");
    const submit = page.locator("form button:not([type=button])");
    await expect(submit).toBeDisabled();
    await page.locator("form select").nth(2).selectOption("8");
    const every = async () => {
      for (const width of [390, 820, 1024, 1280, 1440, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        await noPageOverflow(page);
        await touchTargets(page);
        await accessible(page);
      }
    };
    await every();
    // On a phone the submit button stays on screen from the top of the form.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator("#visit-location-heading").scrollIntoViewIfNeeded();
    await expect(submit).toBeInViewport({ ratio: 1 });
    await page.locator("section[aria-labelledby=visit-location-heading] button").click();
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect(page.locator("[data-field-error]").first()).toBeVisible();
    await every();
  });
  test(`my visits in ${lang}: accessible and within the page at every width`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("rmc-language", l), lang);
    const officer = { id: "o1", username: "je.kadru", name: "A. Kumar", designation: "Junior Engineer", homeOfficeId: 3, active: true };
    const visit = (id: string, over = {}) => ({
      id, visitDate: "2026-11-28", visitTime: "10:59", officeId: 2, ward: 8, serviceId: 10,
      gps: { latitude: 23.37784, longitude: 85.3237, accuracyMetres: 40, capturedAt: "2026-11-28T05:29:00.000Z" },
      issueAction: "7 dogs were found unfit to neuter.", details: { street: "Doranda" }, officerId: "o1",
      officerName: "A. Kumar", officerDesignation: "Junior Engineer", receivedAt: "2026-11-28T05:30:00.000Z",
      voidedAt: null, voidReason: null, ...over,
    });
    await page.route("**/v1/api/anchal/**", (route) =>
      route.fulfill({
        json: new URL(route.request().url()).pathname.endsWith("/session")
          ? { userId: "o1", username: "je.kadru", role: "officer", officeId: null, expiresAt: Date.now() + 3_600_000, officer }
          : { rows: [visit("a"), visit("b", { gps: null, voidedAt: "2026-11-29T05:00:00.000Z", voidReason: "Filed against the wrong ward" }), visit("c", { visitDate: "2026-11-20" })], total: 73 },
      }),
    );
    await page.goto("/anchal/officer/visits");
    await expect(page.getByTestId("visit-c")).toBeVisible();
    for (const width of [390, 820, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await noPageOverflow(page);
      await touchTargets(page);
      await accessible(page);
    }
    // The page's own button goes to the form.
    await page.locator("main button").first().click();
    await expect(page).toHaveURL(/officer\/visit$/);
  });
  test(`user administration in ${lang}: accessible and within the page at every width`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("rmc-language", l), lang);
    const user = (id: string, over = {}) => ({ id, username: `je.${id}`, name: "A. Kumar", designation: "Junior Engineer", homeOfficeId: 3, active: true, role: "FieldOfficer", ...over });
    await page.route("**/v1/api/anchal/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/session"))
        return route.fulfill({ json: { userId: "r", username: "rolemanager", role: "rolemanager", officeId: null, expiresAt: Date.now() + 3_600_000 } });
      if (path.endsWith("/password-reset")) return route.fulfill({ json: { temporaryPassword: "Example-only-1" } });
      return route.fulfill({
        json: [user("a"), user("b", { username: "anchal3", name: "Anchal 3", designation: "Office", role: "AnchalOffice" }), user("c", { active: false }), ...Array.from({ length: 12 }, (_, i) => user(`x${i}`))],
      });
    });
    await page.goto("/anchal/");
    await page.getByTestId("user-x11").getByRole("button").first().click();
    await expect(page.getByRole("dialog")).toBeInViewport();
    for (const width of [390, 820, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await noPageOverflow(page);
      await touchTargets(page);
      await accessible(page);
      const cut = await page.locator("[data-scroll-x]").evaluate((node) => node.scrollWidth - node.clientWidth);
      expect(cut, `user table cut off at ${width}`).toBe(0);
    }
    // The password is shown once, above a long list: it has to come to the reader.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByTestId("user-x11").scrollIntoViewIfNeeded();
    await page.getByRole("dialog").getByRole("button").first().click();
    await expect(page.getByText("Example-only-1")).toBeInViewport();
    await accessible(page);
  });
  test(`sign in, password change and opening balances in ${lang}: accessible and within the page at every width`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("rmc-language", l), lang);
    let state: "out" | "change" | "setup" = "out";
    await page.route("**/v1/api/anchal/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/session"))
        return state === "out"
          ? route.fulfill({ status: 401, json: { code: "UNAUTHENTICATED", message: "Sign in required" } })
          : route.fulfill({ json: { userId: "u", username: "anchal3", role: "office", officeId: 3, expiresAt: Date.now() + 3_600_000, mustChangePassword: state === "change" } });
      if (path.endsWith("/office/setup")) return route.fulfill({ json: null });
      return route.fulfill({ status: 404, json: { code: "NOT_FOUND", message: "unmocked" } });
    });
    const every = async () => {
      for (const width of [390, 820, 1024, 1280, 1440, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        await noPageOverflow(page);
        await touchTargets(page);
        await accessible(page);
      }
    };
    await page.goto("/anchal/");
    await expect(page.locator("input[type=password]")).toHaveCount(1);
    await every();
    state = "change";
    await page.reload();
    await expect(page.locator("input[type=password]")).toHaveCount(3);
    await page.locator("button[type=submit]").click();
    await expect(page.locator("[data-field-error]").first()).toBeVisible();
    await every();
    state = "setup";
    await page.reload();
    const boxes = page.getByRole("table").getByRole("textbox");
    await expect(boxes).toHaveCount(12);
    await page.locator("button[type=submit]").click();
    await expect(page.getByRole("alert")).toBeVisible();
    await every();
    for (const box of await boxes.all()) await box.fill("0");
    await page.locator("button[type=submit]").click();
    await expect(page.locator("#opening-review-heading")).toBeVisible();
    await every();
  });
  test(`daily entry in ${lang}: accessible and within the page at every width`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("rmc-language", l), lang);
    await page.route("**/v1/api/anchal/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/session"))
        return route.fulfill({ json: { userId: "u", username: "anchal1", role: "office", officeId: 1, expiresAt: Date.now() + 3_600_000 } });
      if (path.endsWith("/office/setup"))
        return route.fulfill({ json: { officeId: 1, startDate: "2026-10-01", version: 1, balances: [] } });
      return route.fulfill({ json: { setup: null, entries: [], openings: [{ serviceId: 1, opening: { service: 15, complaints: 0, field: 0 } }] } });
    });
    await page.goto("/anchal/office/backdate");
    const counts = page.locator(".entry-panel input[type=number]");
    await counts.nth(0).fill("12");
    await counts.nth(1).fill("9");
    await expect(page.locator("[data-closing] strong")).toHaveText("18");
    await counts.nth(1).fill("99");
    await page.locator(".entry-panel form select").selectOption("Ward 8");
    await page.locator(".entry-panel input[inputmode=decimal]").fill("0");
    await page.locator("textarea[name=reason]").fill("late");
    await page.locator(".entry-panel form button:not([type=button])").click();
    await expect(page.getByRole("alert")).toBeVisible();
    for (const width of [390, 820, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await noPageOverflow(page);
      await touchTargets(page);
      await accessible(page);
    }
  });
}
test("dashboard and entry: responsive tables, labelled controls and colour contrast", async ({
  page,
}) => {
  await signIn(page, "commissioner");
  await expect(
    page.getByRole("heading", { name: "Anchal-wise performance" }),
  ).toBeVisible();
  // Light only: the dark theme is deliberately not re-valued, so scanning it would
  // gate against the retired palette.
  await page.setViewportSize({ width: 390, height: 844 });
  await noPageOverflow(page);
  await touchTargets(page);
  await accessible(page);
  await page.screenshot({
    path: `test-results/dashboard-mobile.png`,
    fullPage: true,
  });
  // Below the desktop breakpoint Sign out lives in the drawer, not the header.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await signIn(page, testOfficeAccount);
  // Back to phone width: the checks below cover the office screen at 390.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("heading", { name: "Daily service entry", exact: true }),
  ).toBeVisible();
  await noPageOverflow(page);
  await touchTargets(page);
  await accessible(page);
});

test("canceling a service switch preserves both the draft and selected service", async ({
  page,
}) => {
  await signIn(page, testOfficeAccount);
  await expect(
    page.getByRole("combobox", { name: "Ward", exact: true }),
  ).toBeVisible();
  const edit = page.getByRole("button", { name: "Edit entry", exact: true });
  if (await edit.isVisible()) await edit.click();
  // The group headers are buttons too (they carry aria-expanded); the rows are not.
  const rows = page.locator('[aria-label="Municipal services"] button:not([aria-expanded])');
  await page
    .getByRole("combobox", { name: "Ward", exact: true })
    .selectOption("Ward 7");
  page.once("dialog", (dialog) => dialog.dismiss());
  await rows.nth(1).click();
  await expect(rows.nth(0)).toHaveAttribute("aria-current", "true");
  await expect(
    page.getByRole("combobox", { name: "Ward", exact: true }),
  ).toHaveValue("Ward 7");
  page.once("dialog", (dialog) => dialog.accept());
  await rows.nth(1).click();
  await expect(rows.nth(1)).toHaveAttribute("aria-current", "true");
});
test("submitted entries stay read-only until Edit and Cancel restores saved values", async ({
  page,
}) => {
  await signIn(page, testOfficeAccount);
  const ward = page.getByRole("combobox", { name: "Ward", exact: true });
  const edit = page.getByRole("button", { name: "Edit entry", exact: true });
  const submit = page.getByRole("button", {
    name: "Submit entry →",
    exact: true,
  });
  await expect(edit.or(submit)).toBeVisible();
  if (!(await edit.isVisible())) {
    if (!localSetupFixture)
      test.skip(
        true,
        "A saved today entry is required for the read-only check",
      );
    await page.getByRole("spinbutton", { name: "Applications received", exact: true }).fill("0");
    await page.getByRole("spinbutton", { name: "Applications disposed", exact: true }).fill("0");
    await ward.selectOption("Ward 1");
    await submit.click();
    await expect(page.getByRole("status")).toContainText("Entry saved");
  }
  await expect(edit).toBeVisible();
  await expect(ward).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Submit entry →", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByLabel("View service date", { exact: true }),
  ).toHaveCount(0);
  const saved = await ward.inputValue();
  await edit.click();
  await expect(ward).toBeEnabled();
  await ward.selectOption(saved === "Ward 53" ? "Ward 52" : "Ward 53");
  await page
    .getByRole("button", { name: "Cancel editing", exact: true })
    .click();
  await expect(ward).toHaveValue(saved);
  await expect(ward).toBeDisabled();
});

test("office routes gate first login on setup and separate today from backdating", async ({
  page,
}) => {
  let configured = false;
  let reportingStartDate = "2026-10-01";
  let entryReads = 0;
  await page.route("**/v1/api/anchal/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/v1/api/anchal/session") {
      await route.fulfill({
        json: {
          userId: "anchal-route-test",
          username: "anchal1",
          role: "office",
          officeId: 1,
          expiresAt: Date.now() + 60_000,
        },
      });
      return;
    }
    if (url.pathname === "/v1/api/anchal/office/setup") {
      if (route.request().method() === "PUT") configured = true;
      await route.fulfill({
        json: configured
          ? {
              officeId: 1,
              startDate: reportingStartDate,
              version: 1,
              balances: Array.from({ length: 25 }, (_, i) => ({
                serviceId: i + 1,
                opening: { service: 0, complaints: 0, field: 0 },
              })),
            }
          : null,
      });
      return;
    }
    if (url.pathname === "/v1/api/anchal/office/entries") {
      entryReads++;
      await route.fulfill({
        json: { setup: null, entries: [], openings: [] },
      });
      return;
    }
    await route.fulfill({ json: { ok: true } });
  });

  await page.goto("/anchal/");
  await expect(page).toHaveURL(/\/office\/setup$/);
  await expect(
    page.getByRole("heading", { name: "Set opening balances" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Daily service entry" }),
  ).toHaveCount(0);
  const startDate = new Date(`${todayIST()}T00:00:00Z`);
  startDate.setUTCDate(startDate.getUTCDate() - 3);
  reportingStartDate = startDate.toISOString().slice(0, 10);
  await saveOpeningBalances(page, reportingStartDate);
  await expect(page).toHaveURL(/\/office\/today$/);
  await page.reload();
  await expect(page).toHaveURL(/\/office\/today$/);
  await page.goto("/anchal/office/setup");
  await expect(page).toHaveURL(/\/office\/today$/);
  await expect(
    page.getByRole("button", { name: "Today’s Entry", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Backdate Entry", exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Service date", { exact: true })).toHaveCount(0);
  await page
    .getByRole("button", { name: "Backdate Entry", exact: true })
    .click();
  await expect(page).toHaveURL(/\/office\/backdate$/);
  const serviceDate = page.getByLabel("Service date", { exact: true });
  await expect(serviceDate).toHaveAttribute("min", reportingStartDate);
  await expect(serviceDate).toHaveAttribute("max", /.+/);
  await page.goBack();
  await expect(page).toHaveURL(/\/office\/today$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/office\/backdate$/);
  // Counted only once nothing is in flight, before and after, or a late read lands on the wrong side.
  await page.waitForLoadState("networkidle");
  const readsBeforeUnavailableDate = entryReads;
  reportingStartDate = todayIST();
  await page.goto("/anchal/office/backdate");
  await expect(
    page.getByText(
      "Backdated entry becomes available the day after the reporting start date.",
    ),
  ).toBeVisible();
  await expect(page.getByLabel("Service date", { exact: true })).toHaveCount(0);
  await page.waitForLoadState("networkidle");
  // With no day to backdate to, the page asks the server for no entries.
  expect(entryReads).toBe(readsBeforeUnavailableDate);
});

test("an office login without setup redirects to the setup form without crashing", async ({
  page,
}) => {
  let signedIn = false;
  await page.route("**/v1/api/anchal/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/v1/api/anchal/login") {
      signedIn = true;
      return route.fulfill({ json: { ok: true } });
    }
    if (url.pathname === "/v1/api/anchal/session") {
      if (!signedIn)
        return route.fulfill({
          status: 401,
          json: { code: "UNAUTHENTICATED", message: "Sign in required" },
        });
      return route.fulfill({
        json: {
          userId: "unconfigured-office",
          username: "anchal3",
          role: "office",
          officeId: 3,
          expiresAt: Date.now() + 60_000,
        },
      });
    }
    if (url.pathname === "/v1/api/anchal/office/setup")
      return route.fulfill({ json: null });
    return route.fulfill({
      status: 404,
      json: { code: "NOT_FOUND", message: "unmocked" },
    });
  });

  await page.goto("/anchal/");
  await expect(page.getByLabel("Username", { exact: true })).toBeVisible();
  await page.getByLabel("Username", { exact: true }).fill("anchal3");
  await page.getByLabel("Password", { exact: true }).fill("test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/anchal\/office\/setup$/);
  await expect(
    page.getByRole("heading", { name: "Set opening balances", exact: true }),
  ).toBeVisible();
});

test("office navigation can be canceled without losing a dirty entry", async ({
  page,
}) => {
  test.skip(
    true,
    "Requires an isolated mutable fixture; shared staging is intentionally not used for mutation tests.",
  );
  await signIn(page, testOfficeAccount);
  const edit = page.getByRole("button", { name: "Edit entry", exact: true });
  const submit = page.getByRole("button", {
    name: "Submit entry →",
    exact: true,
  });
  await expect(edit.or(submit)).toBeVisible();
  if (await edit.isVisible()) await edit.click();
  await page
    .getByRole("combobox", { name: "Ward", exact: true })
    .selectOption("Ward 7");
  await page.getByLabel("Applications received", { exact: true }).fill("17");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page
    .getByRole("button", { name: "Backdate Entry", exact: true })
    .click();
  await expect(page).toHaveURL(/\/office\/today$/);
  await expect(
    page.getByRole("combobox", { name: "Ward", exact: true }),
  ).toHaveValue("Ward 7");
  await expect(
    page.getByLabel("Applications received", { exact: true }),
  ).toHaveValue("17");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.evaluate(() => {
    window.history.pushState({}, "", "/office/backdate");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(page).toHaveURL(/\/office\/today$/);
  await expect(
    page.getByRole("combobox", { name: "Ward", exact: true }),
  ).toHaveValue("Ward 7");
});

test("an open Today draft rolls forward at IST midnight and can continue as Backdate", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-10-05T18:29:00.000Z") });
  await page.route("**/v1/api/anchal/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/v1/api/anchal/session") {
      await route.fulfill({
        json: {
          userId: "anchal-midnight-test",
          username: "anchal1",
          role: "office",
          officeId: 1,
          expiresAt: Date.now() + 60_000,
        },
      });
      return;
    }
    if (url.pathname === "/v1/api/anchal/office/setup") {
      await route.fulfill({
        json: {
          officeId: 1,
          startDate: "2026-10-01",
          version: 1,
          balances: Array.from({ length: 25 }, (_, i) => ({
            serviceId: i + 1,
            opening: { service: 0, complaints: 0, field: 0 },
          })),
        },
      });
      return;
    }
    if (url.pathname === "/v1/api/anchal/office/entries") {
      await route.fulfill({ json: { setup: null, entries: [], openings: [] } });
      return;
    }
    await route.fulfill({ json: [] });
  });
  await page.goto("/anchal/office/today");
  await expect(
    page.getByRole("heading", { name: "Daily service entry" }),
  ).toBeVisible();
  await page.clock.fastForward(60_000);
  await expect(
    page.getByLabel("Reporting / registration date", { exact: true }),
  ).toHaveValue("2026-10-06");
  await page.getByRole("spinbutton", { name: "Applications received", exact: true }).fill("0");
  await page.getByRole("spinbutton", { name: "Applications disposed", exact: true }).fill("0");
  await page
    .getByRole("combobox", { name: "Ward", exact: true })
    .selectOption("Ward 8");
  await page.clock.setFixedTime(new Date("2026-10-06T18:30:00.000Z"));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByRole("alert")).toContainText(
    "The IST reporting day has changed.",
  );
  await page
    .getByRole("button", { name: "Continue draft in Backdate Entry" })
    .click();
  await expect(page).toHaveURL(/\/office\/backdate$/);
  await expect(page.getByLabel("Service date", { exact: true })).toHaveValue(
    "2026-10-06",
  );
  await expect(
    page.getByRole("combobox", { name: "Ward", exact: true }),
  ).toHaveValue("Ward 8");
  await expect(
    page.getByLabel("Reason for delayed reporting"),
  ).toBeVisible();
});

async function mockUnconfiguredOffice(
  page: import("@playwright/test").Page,
  onPut: (body: unknown) => { status: number; json: unknown },
) {
  const puts: unknown[] = [];
  await page.route("**/v1/api/anchal/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/v1/api/anchal/session")
      return route.fulfill({
        json: {
          userId: "anchal-setup-test",
          username: "anchal3",
          role: "office",
          officeId: 3,
          expiresAt: Date.now() + 60_000,
        },
      });
    if (url.pathname === "/v1/api/anchal/office/setup") {
      if (route.request().method() === "PUT") {
        const body = route.request().postDataJSON();
        puts.push(body);
        return route.fulfill(onPut(body));
      }
      return route.fulfill({ json: null });
    }
    return route.fulfill({ status: 404, json: { code: "NOT_FOUND", message: "unmocked" } });
  });
  return puts;
}

test("setup form refuses bad values beside the box and sends nothing", async ({ page }) => {
  const puts = await mockUnconfiguredOffice(page, () => ({ status: 200, json: {} }));
  await page.goto("/anchal/office/setup");
  const box = page.getByRole("textbox", { name: "New Holding Application Reporting (SAF)", exact: true });
  const review = page.getByRole("button", { name: "Review numbers", exact: true });
  await review.click();
  await expect(page.getByRole("alert")).toContainText("12 boxes need attention");
  await expect(box).toBeFocused();
  for (const [typed, message] of [
    ["", "Enter a number. Type 0 if nothing is pending."],
    ["-5", "Use digits only, for example 25"],
    ["1e5", "Use digits only, for example 25"],
    ["1000000001", "Enter a number up to 1,000,000,000"],
  ]) {
    await box.fill(typed);
    await expect(page.getByText(message).first()).toBeVisible();
  }
  await page.getByLabel(/^First reporting day/).fill("2999-01-01");
  await review.click();
  await expect(page.getByText("Reporting start date cannot be in the future")).toBeVisible();
  expect(puts).toHaveLength(0);
});

for (const width of [1280, 390])
  test(`setup form holds exactly what is typed at ${width}px, and fits`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await mockUnconfiguredOffice(page, () => ({ status: 200, json: {} }));
    await page.goto("/anchal/office/setup");
    const box = page.getByRole("textbox", { name: "New Holding Application Reporting (SAF)", exact: true });
    await box.click();
    await page.keyboard.type("12");
    await box.hover();
    await page.mouse.wheel(0, 200);
    await page.keyboard.press("ArrowDown");
    await expect(box).toHaveValue("12");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await accessible(page);
    for (const each of await page.getByRole("table").getByRole("textbox").all()) await each.fill("3");
    await page.getByRole("button", { name: "Review numbers", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Check before saving" })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await accessible(page);
  });

test("setup form returns to the box the server refuses, in view", async ({ page }) => {
  const puts = await mockUnconfiguredOffice(page, () => ({
    status: 422,
    json: {
      code: "VALIDATION",
      message: "Please correct the highlighted fields",
      fieldErrors: { "balances[2].opening.service": "Enter a valid value" },
    },
  }));
  await page.goto("/anchal/office/setup");
  await saveOpeningBalances(page);
  const box = page.getByRole("textbox", { name: "Municipal Trade Licence Application Reporting", exact: true });
  await expect(box).toBeFocused();
  await expect(box).toBeInViewport();
  await expect(page.getByText("Enter a valid value")).toBeVisible();
  expect(puts).toHaveLength(1);
});
