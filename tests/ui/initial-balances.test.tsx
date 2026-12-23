// @vitest-environment jsdom
// The opening balances lock permanently, per office, the first time they are saved, so the payload, the single
// request, the review gate, every failure's next step and the bilingual strings are all load-bearing.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Language, runtimeText } from "../../src/client/i18n";
import InitialBalances from "../../src/client/pages/InitialBalances";
import { RequestError } from "../../src/client/api";
import { OPENING_SERVICES } from "../../src/domain/opening-balances";
import { dashboardName } from "../../src/domain/service-kind";
import services from "../../src/shared/services.json";

const api = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("../../src/client/api", async () => {
  const actual = await vi.importActual<typeof import("../../src/client/api")>("../../src/client/api");
  return { ...actual, api };
});
vi.mock("sonner", () => ({ toast }));

type User = ReturnType<typeof userEvent.setup>;
function renderBalances(lang: "en" | "hi" = "en") {
  const onSaved = vi.fn(), onDirtyChange = vi.fn();
  render(
    <Language.Provider value={lang}>
      <InitialBalances officeId={6} onSaved={onSaved} onDirtyChange={onDirtyChange} />
    </Language.Provider>,
  );
  return { onSaved, onDirtyChange, user: userEvent.setup() };
}
const box = (id: number, lang: "en" | "hi" = "en") => screen.getByLabelText(dashboardName(id, lang)) as HTMLInputElement;
const button = (name: string | RegExp) => screen.getByRole("button", { name }) as HTMLButtonElement;
async function fillAll(user: User, values: Record<number, string> = {}, lang: "en" | "hi" = "en") {
  for (const s of OPENING_SERVICES) await user.type(box(s.id, lang), values[s.id] ?? "0");
}
async function toReview(user: User, values: Record<number, string> = {}) {
  await fillAll(user, values);
  await user.click(button("Review numbers"));
  await screen.findByRole("heading", { name: "Check before saving" });
}
const refuse = (status: number, message: string, fieldErrors?: Record<string, string>) =>
  api.mockRejectedValueOnce(new RequestError({ code: "X", message, fieldErrors } as never, status));

beforeEach(() => {
  cleanup();
  api.mockReset();
  toast.success.mockReset();
  toast.error.mockReset();
});

describe("entering the numbers", () => {
  it("asks for the 12 services that count and nothing else, every box empty", () => {
    renderBalances();
    const boxes = screen.getAllByRole("textbox") as HTMLInputElement[];
    expect(boxes).toHaveLength(12);
    expect(boxes.every((b) => b.value === "" && b.inputMode === "numeric")).toBe(true);
    expect(screen.queryAllByRole("spinbutton")).toHaveLength(0);
    for (const gone of ["Fogging", "Holding Tax Payment Reporting", "Data Correction Application Reporting"])
      expect(screen.queryByText(gone)).toBeNull();
    expect(screen.getByText("0 of 12 filled")).toBeTruthy();
    expect(screen.getByText("You can save this only once. It cannot be changed afterwards.")).toBeTruthy();
  });

  it("says what to type on leaving an empty box, not before, and clears it once valid", async () => {
    const { user } = renderBalances();
    await user.click(box(1));
    expect(screen.queryByText("Enter a number. Type 0 if nothing is pending.")).toBeNull();
    await user.tab();
    const message = await screen.findByText("Enter a number. Type 0 if nothing is pending.");
    expect(box(1).getAttribute("aria-invalid")).toBe("true");
    expect(box(1).getAttribute("aria-describedby")).toBe(message.id);
    await user.type(box(1), "0");
    await waitFor(() => expect(box(1).getAttribute("aria-invalid")).toBeNull());
    expect(screen.getByText("1 of 12 filled")).toBeTruthy();
  });

  it("Review with bad boxes lists them, focuses the first, and sends nothing", async () => {
    const { user } = renderBalances();
    await fillAll(user, { 3: "-5", 26: "2.5", 32: "x" });
    await user.click(button("Review numbers"));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("3 boxes need attention");
    expect(document.activeElement).toBe(box(3));
    await user.click(within(alert).getByRole("button", { name: /Banquet Hall Licence$/ }));
    expect(document.activeElement).toBe(box(32));
    expect(api).not.toHaveBeenCalled();
  });

  it("refuses a missing first reporting day", async () => {
    const { user } = renderBalances();
    await fillAll(user);
    await user.clear(screen.getByLabelText(/^First reporting day/));
    await user.click(button("Review numbers"));
    expect(await screen.findByText("Reporting start date is required")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Check before saving" })).toBeNull();
  });
});

describe("the review before the one permanent save", () => {
  it("shows the Anchal, the day, all 12 numbers and the total, and sends nothing yet", async () => {
    const { user } = renderBalances();
    await toReview(user, { 1: "45", 26: "1200" });
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Check before saving" }));
    expect(screen.getByText("Anchal 6")).toBeTruthy();
    expect(screen.getByText("1,245")).toBeTruthy();
    expect(screen.getAllByRole("row")).toHaveLength(13);
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
    expect(api).not.toHaveBeenCalled();
  });

  it("asks again when every number is 0", async () => {
    const { user } = renderBalances();
    await toReview(user);
    expect(screen.getByText("All 12 services are 0. Save only if nothing is pending.")).toBeTruthy();
  });

  it("goes back with every number intact and the Review button focused", async () => {
    const { user } = renderBalances();
    await toReview(user, { 1: "45", 32: "7" });
    await user.click(button("Go back and edit"));
    expect([box(1).value, box(32).value, box(3).value]).toEqual(["45", "7", "0"]);
    expect(document.activeElement).toBe(button("Review numbers"));
  });

  it("saves once on a double click, with 32 services in the payload the server expects", async () => {
    let finish!: (v: unknown) => void;
    api.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const { user, onSaved, onDirtyChange } = renderBalances();
    const date = (screen.getByLabelText(/^First reporting day/) as HTMLInputElement).value;
    await toReview(user, { 3: "12" });
    await user.dblClick(button("Save permanently"));
    expect(button("Saving…").disabled).toBe(true);
    expect(button("Go back and edit").disabled).toBe(true);
    finish({});
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(api).toHaveBeenCalledTimes(1);
    const [path, method, body] = api.mock.calls[0];
    expect([path, method]).toEqual(["/office/setup", "PUT"]);
    expect(Object.keys(body).sort()).toEqual(["balances", "expectedVersion", "reason", "requestId", "startDate"]);
    expect([body.expectedVersion, body.reason, body.startDate]).toEqual([null, null, date]);
    expect(body.balances).toHaveLength(services.length);
    expect(body.balances[2]).toEqual({ serviceId: 3, opening: { service: 12, complaints: 0, field: 0 } });
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
    expect(toast.success).toHaveBeenCalledWith("Opening balances saved");
  });
});

describe("when the save fails", () => {
  const fail = async (arrange: () => void) => {
    arrange();
    const shown = renderBalances();
    await toReview(shown.user, { 1: "45" });
    await shown.user.click(button("Save permanently"));
    return { ...shown, alert: await screen.findByRole("alert") };
  };

  it("no connection: keeps the numbers and retries with the same request id", async () => {
    const { user, alert, onSaved } = await fail(() => api.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValueOnce({}));
    expect(alert.textContent).toContain("No connection. Your numbers are still here.");
    await user.click(button("Save permanently"));
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(api.mock.calls[1][2].requestId).toBe(api.mock.calls[0][2].requestId);
  });

  it("server fault: says to try again and leaves Save available", async () => {
    const { alert } = await fail(() => refuse(500, "Request failed (500)"));
    expect(alert.textContent).toContain("Try again in a minute.");
    expect(alert.textContent).not.toContain("500");
    expect(button("Save permanently").disabled).toBe(false);
  });

  it("already saved by a colleague: offers the way on, and no Save", async () => {
    const { user, alert, onSaved } = await fail(() => refuse(409, "Opening balances have already been set and cannot be changed"));
    expect(alert.textContent).toContain("Opening balances for this Anchal are already saved.");
    expect(screen.queryByRole("button", { name: "Save permanently" })).toBeNull();
    await user.click(button("Continue to Today’s Entry"));
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it("session ended: numbers stay readable and the clerk can sign in again", async () => {
    const { user, alert, onSaved } = await fail(() => refuse(401, "Please sign in"));
    expect(alert.textContent).toContain("Note your numbers, then sign in again.");
    expect(screen.getAllByText("45").length).toBeGreaterThan(0);
    await user.click(button("Sign in again"));
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it("a refusal of a listed box returns to it", async () => {
    refuse(422, "Please correct the highlighted fields", { "balances[3].opening.service": "Enter a valid value" });
    const { user } = renderBalances();
    await toReview(user, { 4: "9" });
    await user.click(button("Save permanently"));
    expect(await screen.findByText("Enter a valid value")).toBeTruthy();
    expect(document.activeElement).toBe(box(4));
    expect(box(4).value).toBe("9");
    expect(screen.getByRole("alert").textContent).toContain("1 box needs attention");
  });

  it("a refusal of something not on the page says what it was, never 'highlighted fields'", async () => {
    const { alert } = await fail(() => refuse(422, "Please correct the highlighted fields", { "balances[4]": "Enter a valid value" }));
    expect(alert.textContent).toContain("Enter a valid value");
    expect(alert.textContent).not.toContain("highlighted");
  });
});

describe("in Hindi", () => {
  it("speaks Hindi on the form, the review and a failure", async () => {
    refuse(500, "Request failed (500)");
    const { user } = renderBalances("hi");
    expect(screen.getByRole("heading", { name: "प्रारंभिक शेष दर्ज करें" })).toBeTruthy();
    await fillAll(user, {}, "hi");
    await user.click(button("संख्याएँ जाँचें"));
    expect(await screen.findByRole("heading", { name: "सहेजने से पहले जाँच लें" })).toBeTruthy();
    await user.click(button("स्थायी रूप से सहेजें"));
    expect((await screen.findByRole("alert")).textContent).toContain("पोर्टल अभी सहेज नहीं सका");
  });
});

it("translates the server's setup message for the current service count", () => {
  const english = `Confirm nonnegative opening balances for all ${services.length} services`;
  expect(runtimeText(english, "hi")).not.toBe(english);
});
