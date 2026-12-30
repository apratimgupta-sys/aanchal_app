// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Language } from "../../src/client/i18n";
import { RequestError } from "../../src/client/api";
import Engineering from "../../src/client/pages/Engineering";
import type { EngineeringWork } from "../../src/domain/engineering";

const getEngineeringWorks = vi.hoisted(() => vi.fn());
vi.mock("../../src/client/engineering-data", () => ({ getEngineeringWorks }));

const work = (over: Partial<EngineeringWork>): EngineeringWork => ({
  no: 1, name: "Paver block road", contractor: "Asha Construction", head: "15TH FC", wards: [4], cityWide: false, stage: "progress",
  remark: "60% done", physical: 60, approvalNo: "5", approvalDates: ["2024-03-16"], approved: 1_000_000, agreementDate: "2025-01-15",
  agreement: 900_000, duration: "90 Days", due: "2020-01-01", spent: 100_000, ...over,
});
const works = [
  work({}),
  work({ no: 2, name: "Drain at Harmu", stage: "completed", wards: [26], spent: 950_000, physical: 100 }),
  work({ no: 3, name: "Pond", stage: "tender", contractor: null, agreement: null, agreementDate: null, duration: null, due: null, spent: 0, physical: 0, wards: [26], head: null }),
];

function open(lang: "en" | "hi" = "en") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Language.Provider value={lang}><Engineering /></Language.Provider>
    </QueryClientProvider>,
  );
}
const rows = () => screen.queryAllByTestId(/^work-\d+$/).map((row) => row.dataset.testid);
const tile = (name: string) => within(screen.getByRole("group", { name: "Show works by status" })).getByRole("button", { name });

beforeEach(() => {
  cleanup();
  getEngineeringWorks.mockReset();
  getEngineeringWorks.mockResolvedValue(works);
});

describe("Engineering works", () => {
  it("shows every work's status without a click", async () => {
    open();
    const row = within(await screen.findByTestId("work-1"));
    for (const said of ["In progress", "60% done", "60%", "₹1L", "of ₹9L", "Asha Construction"]) expect(row.getByText(said)).toBeTruthy();
    expect(row.getByText(/years late$/)).toBeTruthy();
    expect(within(screen.getByTestId("work-2")).getByText("₹50,000 over")).toBeTruthy();
    expect(within(screen.getByTestId("work-3")).getByText("No agreement yet")).toBeTruthy();
    expect(rows()).toHaveLength(3);
  });

  it("filters by a status in one click, and shows everything on a second", async () => {
    open();
    await screen.findByTestId("work-1");
    await userEvent.click(tile("1 Tender"));
    expect(rows()).toEqual(["work-3"]);
    expect(screen.getByRole("heading", { level: 2, name: "Tender" })).toBeTruthy();
    await userEvent.click(tile("1 Tender"));
    expect(rows()).toHaveLength(3);
  });

  it("turns the status counts into the chosen ward's", async () => {
    open();
    await screen.findByTestId("work-1");
    await userEvent.selectOptions(screen.getByLabelText("Ward"), "26");
    expect(tile("2 All works")).toBeTruthy();
    expect(tile("0 In progress")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(tile("3 All works")).toBeTruthy();
  });

  it("opens the rest of the record under the work", async () => {
    open();
    const name = await screen.findByRole("button", { name: /^1\. Paver block road/ });
    expect(screen.queryByText("Funding head")).toBeNull();
    await userEvent.click(name);
    expect(name.getAttribute("aria-expanded")).toBe("true");
    for (const said of ["₹10,00,000.00", "Letter 5 · 16 Mar 2024", "₹9,00,000.00", "15 Jan 2025 · 90 Days", "15TH FC"]) expect(screen.getByText(said)).toBeTruthy();
  });

  it("says when nothing matches", async () => {
    open();
    await screen.findByTestId("work-1");
    await userEvent.type(screen.getByLabelText("Search"), "zzz");
    expect(screen.getByText("No works match these filters.")).toBeTruthy();
  });

  it("tells a report that was never added from a failed load", async () => {
    getEngineeringWorks.mockRejectedValue(new RequestError({ code: "ENGINEERING_REPORT_MISSING", message: "" }, 503));
    open();
    expect((await screen.findByRole("alert")).textContent).toContain("has not been added to the server");
  });

  it("pages a long list and goes back to page one when the filter changes", async () => {
    getEngineeringWorks.mockResolvedValue(Array.from({ length: 60 }, (_, i) => work({ no: i + 1, wards: [i < 55 ? 4 : 5] })));
    open();
    await screen.findByTestId("work-1");
    await userEvent.click(screen.getAllByRole("button", { name: "Next" })[0]!);
    expect(rows()).toHaveLength(10);
    await userEvent.selectOptions(screen.getByLabelText("Ward"), "4");
    expect(rows()).toHaveLength(50);
  });
});
