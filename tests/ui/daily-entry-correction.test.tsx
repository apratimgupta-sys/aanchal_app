// @vitest-environment jsdom
// Data correction is reported by the service corrected: one card on the list, and a dropdown over its parts.
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import services from "../../src/shared/services.json";
import { Language } from "../../src/client/i18n";
import { ENTRY_LIST } from "../../src/domain/daily-entry-order";
import { childrenOf, parentOf } from "../../src/domain/service-kind";
import { servicePosition } from "./service-position";
import DailyEntry from "../../src/client/pages/DailyEntry";

const api = vi.hoisted(() => vi.fn());
const RequestError = vi.hoisted(
  () =>
    class RequestError extends Error {
      detail: { fieldErrors?: Record<string, string> | null };
      constructor(message: string, detail: { fieldErrors?: Record<string, string> | null } = {}) {
        super(message);
        this.detail = detail;
      }
    },
);
vi.mock("../../src/client/api", () => ({ api, RequestError }));

const OPENINGS = Array.from({ length: services.length }, (_, i) => ({
  serviceId: i + 1,
  opening: { service: 0, complaints: 0, field: 0 },
}));
const PARTS = childrenOf(parentOf(childrenOf(services.find((s) => childrenOf(s.id).length > 0)!.id)[0])!);
const HEADING = parentOf(PARTS[0])!;
const nameOf = (id: number, lang: "en" | "hi" = "en") => {
  const s = services.find((x) => x.id === id)!;
  return lang === "hi" ? s.name : s.en;
};
const LABEL_EN = "Correction for which service";
const LABEL_HI = "किस सेवा के लिए सुधार";

const entryFor = (serviceId: number) => ({
  id: 900 + serviceId,
  serviceId,
  serviceDate: "2020-01-01",
  reportingDate: "2020-01-01",
  createdAt: "2020-01-01T05:00:00Z",
  version: 1,
  ward: "Ward 4",
  received: 1,
  completed: 0,
  amountPaise: 0,
  opening: { service: 0, complaints: 0, field: 0 },
});

async function renderForm(entries: object[] = [], lang: "en" | "hi" = "en") {
  cleanup();
  api.mockReset();
  api.mockImplementation(async (_path: string, method = "GET") =>
    method === "GET" ? { setup: null, entries, openings: OPENINGS } : {},
  );
  const user = userEvent.setup();
  render(
    <Language.Provider value={lang}>
      <DailyEntry
        officeId={1}
        mode="today"
        startDate="2020-01-01"
        onDirtyChange={() => {}}
        preserveDraftSignal={0}
        onContinueDraftInBackdate={() => {}}
      />
    </Language.Provider>,
  );
  await screen.findByText(lang === "hi" ? /दैनिक सेवा/ : /daily service entry/i);
  return user;
}

const item = () => screen.getByRole("button", { name: new RegExp(`^${servicePosition(HEADING)}(?!\\d)`) });
const dropdown = (lang: "en" | "hi" = "en") =>
  screen.getByRole("combobox", { name: lang === "hi" ? LABEL_HI : LABEL_EN }) as HTMLSelectElement;
const number = (name: string) => screen.getByRole("spinbutton", { name }) as HTMLInputElement;
const eyebrow = () => document.querySelector(".entry-panel .eyebrow")?.textContent ?? "";

beforeEach(() => {
  cleanup();
});
afterEach(() => vi.restoreAllMocks());

describe("data correction on the daily entry", () => {
  it("lists ten items and shows Data Correction once, with none of its four parts as an item", async () => {
    await renderForm();
    const list = screen.getByRole("list", { name: "Municipal services" });
    expect(list.querySelectorAll("button[aria-current], button:not([aria-expanded])").length).toBe(ENTRY_LIST.length);
    expect(ENTRY_LIST).toHaveLength(10);
    expect(screen.getAllByRole("button", { name: new RegExp(nameOf(HEADING)) })).toHaveLength(1);
    for (const id of PARTS) expect(screen.queryByRole("button", { name: new RegExp(`^${servicePosition(id)}(?!\\d)`) })).toBeNull();
  });

  it("opening Data Correction shows the dropdown with the four parts in order and the first selected", async () => {
    const user = await renderForm();
    expect(screen.queryByRole("combobox", { name: LABEL_EN })).toBeNull();
    await user.click(item());
    const select = dropdown();
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual(PARTS.map((id) => nameOf(id)));
    expect(select.value).toBe(String(PARTS[0]));
    expect(eyebrow()).toMatch(/SERVICE 04\.1\b/);
    expect(item().getAttribute("aria-current")).toBe("true");
  });

  it("choosing a service in the dropdown switches the form to that service", async () => {
    const user = await renderForm();
    await user.click(item());
    await user.selectOptions(dropdown(), String(PARTS[2]));
    expect(eyebrow()).toMatch(/SERVICE 04\.3\b/);
    expect(screen.getByRole("heading", { name: nameOf(PARTS[2]) })).toBeTruthy();
    await user.selectOptions(screen.getByRole("combobox", { name: "Ward" }), "Ward 4");
    await user.type(number("Applications received"), "3");
    await user.type(number("Applications disposed"), "1");
    await user.type(screen.getByRole("textbox", { name: /^amount collected/i }), "10");
    await user.click(screen.getByRole("button", { name: /submit entry/i }));
    await waitFor(() => expect(api.mock.calls.some((c) => c[1] === "POST")).toBe(true));
    const post = api.mock.calls.find((c) => c[1] === "POST")!;
    expect(post[2].input.serviceId).toBe(PARTS[2]);
    expect(post[2].input.received).toBe(3);
    expect(post[2].input.completed).toBe(1);
  });

  it("changing the dropdown with an unsaved draft asks first, and keeping the draft keeps the selection", async () => {
    const user = await renderForm();
    await user.click(item());
    await user.type(number("Applications received"), "5");
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    await user.selectOptions(dropdown(), String(PARTS[1]));
    expect(confirm).toHaveBeenCalledWith("Discard unsaved changes?");
    expect(dropdown().value).toBe(String(PARTS[0]));
    expect(number("Applications received").value).toBe("5");

    confirm.mockReturnValue(true);
    await user.selectOptions(dropdown(), String(PARTS[1]));
    expect(dropdown().value).toBe(String(PARTS[1]));
    expect(number("Applications received").value).toBe("");
  });

  it("a part with an entry shows a tick in the dropdown and the card shows a tick", async () => {
    const user = await renderForm([entryFor(PARTS[1])]);
    expect(item().querySelector('[role="img"]')!.getAttribute("aria-label")).toBe("Submitted");
    await user.click(item());
    const texts = Array.from(dropdown().options).map((o) => o.textContent ?? "");
    texts.forEach((text, i) => expect(text.endsWith("✓")).toBe(i === 1));

    await renderForm([]);
    expect(item().querySelector('[role="img"]')!.getAttribute("aria-label")).toBe("Not submitted");
  });

  it("an old entry for the heading itself does not tick the card", async () => {
    await renderForm([entryFor(services.find((s) => s.id === HEADING)!.id)]);
    expect(item().querySelector('[role="img"]')!.getAttribute("aria-label")).toBe("Not submitted");
  });

  it("a part is asked the same three questions as before, worded as applications", async () => {
    const user = await renderForm();
    await user.click(item());
    expect(number("Applications received")).toBeTruthy();
    expect(number("Applications disposed")).toBeTruthy();
    expect(screen.getByRole("textbox", { name: /^amount collected/i })).toBeTruthy();
    // The form no longer has a "Nothing to report" tick for any service; a part has exactly the controls the
    // first service has.
    const names = () =>
      Array.from(document.querySelectorAll(".entry-panel form input, .entry-panel form select, .entry-panel form textarea")).map(
        (el) => el.getAttribute("aria-label") ?? "",
      );
    const part = names();
    await renderForm();
    expect(names()).toEqual(part);
  });

  it("in Hindi the dropdown is labelled किस सेवा के लिए सुधार and the options are the Hindi names", async () => {
    const user = await renderForm([], "hi");
    await user.click(item());
    const select = dropdown("hi");
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual(PARTS.map((id) => nameOf(id, "hi")));
  });
});


// The licence reporting is the same pattern under a second heading: one card, a dropdown over three parts, each filed
// on its own with received and disposed and no amount.
const LICENCE_HEADING = 24;
const LICENCE_PARTS = childrenOf(LICENCE_HEADING);
const LICENCE_LABEL_EN = "Licence for";
const LICENCE_LABEL_HI = "किसके लिए लाइसेंस";
const licenceItem = () => screen.getByRole("button", { name: new RegExp(`^${servicePosition(LICENCE_HEADING)}(?!\\d)`) });
const licenceDropdown = (lang: "en" | "hi" = "en") =>
  screen.getByRole("combobox", { name: lang === "hi" ? LICENCE_LABEL_HI : LICENCE_LABEL_EN }) as HTMLSelectElement;

describe("the licence reporting on the daily entry", () => {
  it("opening it shows the dropdown with the three parts in order and the first selected", async () => {
    const user = await renderForm();
    expect(screen.queryByRole("combobox", { name: LICENCE_LABEL_EN })).toBeNull();
    await user.click(licenceItem());
    const select = licenceDropdown();
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual(LICENCE_PARTS.map((id) => nameOf(id)));
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual(["Lodge Licence", "Hostel Licence", "Banquet Hall Licence"]);
    expect(select.value).toBe(String(LICENCE_PARTS[0]));
    expect(eyebrow()).toMatch(/SERVICE 07\.1\b/);
    expect(licenceItem().getAttribute("aria-current")).toBe("true");
    // The heading's own dropdown is not the Data Correction one.
    expect(screen.queryByRole("combobox", { name: LABEL_EN })).toBeNull();
  });

  it("filing a chosen part posts that part's id with received and disposed and no amount", async () => {
    const user = await renderForm();
    await user.click(licenceItem());
    await user.selectOptions(licenceDropdown(), String(LICENCE_PARTS[2]));
    expect(eyebrow()).toMatch(/SERVICE 07\.3\b/);
    expect(screen.getByRole("heading", { name: nameOf(LICENCE_PARTS[2]) })).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: /^amount collected/i })).toBeNull();
    await user.selectOptions(screen.getByRole("combobox", { name: "Ward" }), "Ward 4");
    await user.type(number("Received"), "4");
    await user.type(number("Disposed"), "2");
    await user.click(screen.getByRole("button", { name: /submit entry/i }));
    await waitFor(() => expect(api.mock.calls.some((c) => c[1] === "POST")).toBe(true));
    const post = api.mock.calls.find((c) => c[1] === "POST")!;
    expect(post[2].input.serviceId).toBe(LICENCE_PARTS[2]);
    expect(post[2].input.received).toBe(4);
    expect(post[2].input.completed).toBe(2);
  });

  it("changing the dropdown with an unsaved draft asks first, and keeping the draft keeps the selection", async () => {
    const user = await renderForm();
    await user.click(licenceItem());
    await user.type(number("Received"), "5");
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    await user.selectOptions(licenceDropdown(), String(LICENCE_PARTS[1]));
    expect(confirm).toHaveBeenCalledWith("Discard unsaved changes?");
    expect(licenceDropdown().value).toBe(String(LICENCE_PARTS[0]));
    expect(number("Received").value).toBe("5");

    confirm.mockReturnValue(true);
    await user.selectOptions(licenceDropdown(), String(LICENCE_PARTS[1]));
    expect(licenceDropdown().value).toBe(String(LICENCE_PARTS[1]));
    expect(number("Received").value).toBe("");
  });

  it("an old entry for the heading itself does not tick the card or the dropdown", async () => {
    const user = await renderForm([entryFor(LICENCE_HEADING)]);
    expect(licenceItem().querySelector('[role="img"]')!.getAttribute("aria-label")).toBe("Not submitted");
    await user.click(licenceItem());
    for (const o of Array.from(licenceDropdown().options)) expect(o.textContent!.endsWith("✓")).toBe(false);
  });

  it("in Hindi the dropdown is labelled किसके लिए लाइसेंस and the options are the Hindi names", async () => {
    const user = await renderForm([], "hi");
    await user.click(licenceItem());
    const select = licenceDropdown("hi");
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual(LICENCE_PARTS.map((id) => nameOf(id, "hi")));
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual(["लॉज लाइसेंस", "हॉस्टल लाइसेंस", "बैंक्वेट हॉल लाइसेंस"]);
  });
});
