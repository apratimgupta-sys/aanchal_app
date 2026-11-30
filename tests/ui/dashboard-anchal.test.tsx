// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AnchalSection from "../../src/client/pages/dashboard/AnchalSection";
import { todayIST } from "../../src/domain/ledger";
import { addDays } from "../../src/domain/period";
import services from "../../src/shared/services.json";
import { anchalRow, paths, renderWithin, route } from "./dashboard-harness";
import { DASHBOARD_IDS, dashboardNameOf, servicePosition } from "./service-position";

const api = vi.hoisted(() => vi.fn());
vi.mock("../../src/client/api", () => ({ api }));

const today = todayIST();
const table = () => screen.getByRole("table");
const head = () => Array.from(table().querySelectorAll("thead th")).map((th) => th.textContent!.trim());
const cells = (row: Element) => Array.from(row.querySelectorAll("td")).map((td) => td.textContent!.trim());
const bodyRows = () => Array.from(table().querySelectorAll("tbody tr"));
const totalRow = () => table().querySelector("tfoot tr")!;
const lastPath = () => paths(api, "/dashboard?").at(-1);

async function shown(lang: "en" | "hi" = "en", onStamp?: (stamp: string) => void) {
  renderWithin(<AnchalSection onStamp={onStamp} />, lang);
  await waitFor(() => expect(bodyRows().length).toBeGreaterThan(0));
}

beforeEach(() => {
  api.mockReset();
});
afterEach(() => cleanup());

describe("the Anchal-wise performance section", () => {
  it("shows what each Anchal received, disposed, has pending and collected, and the total", async () => {
    route(api, { anchals: [anchalRow(), anchalRow({ officeId: 2, received: 10, completed: 5, pending: 3, disposalPct: 50, amountPaise: 100000 })] });
    await shown();

    expect(screen.getByRole("heading", { level: 2, name: "Anchal-wise performance" })).toBeTruthy();
    expect(head()).toEqual(["Anchal", "Received", "Disposed", "Pending", "Disposal %", "Collected (₹)"]);
    expect(cells(bodyRows()[0])).toEqual(["Anchal 1", "40", "30", "12", "75.0%", "₹2,500.00"]);
    expect(cells(bodyRows()[1])).toEqual(["Anchal 2", "10", "5", "3", "50.0%", "₹1,000.00"]);
    expect(cells(totalRow())).toEqual(["TOTAL", "50", "35", "15", "70.0%", "₹3,500.00"]);
  });

  it("groups the counts in rows and total the Indian way, and leaves a recorded zero and the dash alone", async () => {
    route(api, { anchals: [anchalRow({ received: 1234, completed: 1000, pending: 234 }), anchalRow({ officeId: 2, received: 0, completed: 0, pending: 0, disposalPct: null })] });
    await shown();

    expect(cells(bodyRows()[0]).slice(1, 4)).toEqual(["1,234", "1,000", "234"]);
    expect(cells(bodyRows()[1])).toEqual(["Anchal 2", "0", "0", "0", "—", "₹2,500.00"]);
    expect(cells(totalRow()).slice(1, 4)).toEqual(["1,234", "1,000", "234"]);
  });

  it("says it in Hindi", async () => {
    route(api, { anchals: [anchalRow()] });
    await shown("hi");

    expect(screen.getByRole("heading", { level: 2, name: "अंचलवार प्रदर्शन" })).toBeTruthy();
    expect(head()).toEqual(["अंचल", "प्राप्त", "निस्तारित", "लंबित", "निस्तारण %", "संग्रहित (₹)"]);
    expect(cells(bodyRows()[0])[0]).toBe("अंचल 1");
    expect(cells(totalRow())[0]).toBe("कुल");
  });

  it("asks for today first, and for the period chosen after that", async () => {
    route(api, { anchals: [anchalRow()] });
    await shown();
    expect(paths(api, "/dashboard?")[0]).toBe(`/dashboard?from=${today}&to=${today}`);

    await userEvent.setup().click(screen.getByRole("button", { name: "Past 7 days" }));
    await waitFor(() => expect(lastPath()).toBe(`/dashboard?from=${addDays(today, -6)}&to=${today}`));

    await userEvent.setup().click(screen.getByRole("button", { name: "This month" }));
    await waitFor(() => expect(lastPath()).toBe(`/dashboard?from=${today.slice(0, 8)}01&to=${today}`));
  });

  it("offers the fifteen daily services in the entry form's order and numbering, and pins to the one chosen", async () => {
    route(api, { anchals: [anchalRow()] });
    await shown();
    const select = screen.getByLabelText("Service") as HTMLSelectElement;
    const name = (id: number) => dashboardNameOf(id, "en", services.find((s) => s.id === id)!.en);

    expect(Array.from(select.options).map((o) => o.textContent)).toEqual([
      "All 15 services",
      ...DASHBOARD_IDS.map((id) => `${servicePosition(id)} · ${name(id)}`),
    ]);

    await userEvent.setup().selectOptions(select, "11");
    await waitFor(() => expect(lastPath()).toBe(`/dashboard?from=${today}&to=${today}&serviceId=11`));
  });

  // Blank means the service does not record the figure; zero means nothing happened.
  it.each([
    ["a collection, which keeps no queue", "2", ["Anchal 1", "", "", "", "", "₹2,500.00"]],
    ["a queue that takes no money", "11", ["Anchal 1", "40", "30", "12", "75.0%", ""]],
    ["a queue that also takes a fee", "1", ["Anchal 1", "40", "30", "12", "75.0%", "₹2,500.00"]],
  ])("pinned to %s, leaves blank what that service does not record", async (_, serviceId, expected) => {
    route(api, { anchals: [anchalRow()] });
    await shown();

    await userEvent.setup().selectOptions(screen.getByLabelText("Service"), serviceId);
    await waitFor(() => expect(lastPath()).toContain(`serviceId=${serviceId}`));

    await waitFor(() => expect(cells(bodyRows()[0])).toEqual(expected));
    expect(cells(totalRow()).slice(1)).toEqual(expected.slice(1));
  });

  it("asks for nothing while the custom period cannot be asked for, and says why once both dates are in", async () => {
    route(api, { anchals: [anchalRow()] });
    await shown();
    await userEvent.setup().click(screen.getByRole("button", { name: "Custom" }));
    const asked = api.mock.calls.length;

    fireEvent.change(screen.getByLabelText("From date"), { target: { value: addDays(today, -5) } });
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.change(screen.getByLabelText("To date"), { target: { value: addDays(today, -10) } });

    expect(screen.getByRole("alert").textContent).toBe("Start date must be on or before the end date.");
    expect(api.mock.calls.length).toBe(asked);

    fireEvent.change(screen.getByLabelText("To date"), { target: { value: addDays(today, -1) } });
    await waitFor(() => expect(lastPath()).toBe(`/dashboard?from=${addDays(today, -5)}&to=${addDays(today, -1)}`));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    ["en", "Invalid reporting filters"],
    ["hi", "रिपोर्टिंग फ़िल्टर गलत हैं"],
  ] as const)("shows the server's refusal inside its own card (%s)", async (lang, message) => {
    api.mockRejectedValue(new Error("Invalid reporting filters"));
    renderWithin(<AnchalSection />, lang);

    expect((await screen.findByRole("alert")).textContent).toBe(message);
  });

  it.each([
    ["2", [1, 2, 3, 4]],
    ["11", [5]],
  ])("pinned to service %s, the cells left blank are empty and hidden when empty on a phone", async (serviceId, blank) => {
    route(api, { anchals: [anchalRow()] });
    await shown();

    await userEvent.setup().selectOptions(screen.getByLabelText("Service"), serviceId);
    await waitFor(() => expect(lastPath()).toContain(`serviceId=${serviceId}`));
    await waitFor(() => expect(cells(bodyRows()[0])[blank[0]]).toBe(""));

    for (const row of [bodyRows()[0], totalRow()]) {
      const tds = Array.from(row.querySelectorAll("td"));
      for (const i of blank) {
        expect(tds[i].childNodes.length).toBe(0);
        expect(tds[i].className).toContain("max-lg:empty:hidden");
      }
    }
  });

  it("carries nothing about filing", async () => {
    route(api, { anchals: [anchalRow({ submitted: 7, expected: 10 })] });
    await shown();

    expect(document.body.textContent).not.toMatch(/filed|reports|7 \/ 10/i);
  });

  it("passes the time of its figures upward", async () => {
    const onStamp = vi.fn();
    route(api, { anchals: [anchalRow()], updatedAt: "2026-11-20T05:00:00.000Z" });
    await shown("en", onStamp);

    await waitFor(() => expect(onStamp).toHaveBeenLastCalledWith("2026-11-20T05:00:00.000Z"));
  });

  it("shows no figures while the custom period cannot be asked for", async () => {
    route(api, { anchals: [anchalRow()] });
    await shown();
    await userEvent.setup().click(screen.getByRole("button", { name: "Custom" }));

    fireEvent.change(screen.getByLabelText("From date"), { target: { value: addDays(today, -5) } });
    fireEvent.change(screen.getByLabelText("To date"), { target: { value: addDays(today, -10) } });
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();

    fireEvent.change(screen.getByLabelText("To date"), { target: { value: addDays(today, -1) } });
    await waitFor(() => expect(screen.getByRole("table")).toBeTruthy());
  });

  it("shows the refusal and no figures when the request for the new choice fails", async () => {
    route(api, { anchals: [anchalRow()] });
    await shown();
    api.mockRejectedValue(new Error("Invalid reporting filters"));

    await userEvent.setup().click(screen.getByRole("button", { name: "Past 7 days" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Invalid reporting filters");
    expect(screen.queryByRole("table")).toBeNull();
  });

  // A recorded zero prints as zero; only an unrecorded figure is blank.
  it.each([
    ["1", ["Anchal 1", "0", "0", "0", "—", "₹0.00"]],
    ["2", ["Anchal 1", "", "", "", "", "₹0.00"]],
    ["11", ["Anchal 1", "0", "0", "0", "—", ""]],
  ])("prints real zeros as zeros when pinned to service %s, blank only where unrecorded", async (serviceId, expected) => {
    route(api, { anchals: [anchalRow({ received: 0, completed: 0, pending: 0, disposalPct: null, amountPaise: 0 })] });
    await shown();

    await userEvent.setup().selectOptions(screen.getByLabelText("Service"), serviceId);
    await waitFor(() => expect(lastPath()).toContain(`serviceId=${serviceId}`));

    await waitFor(() => expect(cells(bodyRows()[0])).toEqual(expected));
  });

  it("drops the service from the request when All services is chosen again", async () => {
    route(api, { anchals: [anchalRow()] });
    await shown();
    const user = userEvent.setup();
    await user.selectOptions(screen.getByLabelText("Service"), "11");
    await waitFor(() => expect(lastPath()).toContain("serviceId=11"));

    await user.selectOptions(screen.getByLabelText("Service"), "All 15 services");

    await waitFor(() => expect(lastPath()).toBe(`/dashboard?from=${today}&to=${today}`));
  });

  it("labels the service filter and names its services in Hindi", async () => {
    route(api, { anchals: [anchalRow()] });
    await shown("hi");
    const select = screen.getByLabelText("सेवा") as HTMLSelectElement;
    const name = (id: number) => dashboardNameOf(id, "hi", services.find((s) => s.id === id)!.name);

    expect(Array.from(select.options).map((o) => o.textContent)).toEqual([
      "सभी 15 सेवाएँ",
      ...DASHBOARD_IDS.map((id) => `${servicePosition(id)} · ${name(id)}`),
    ]);
  });

  it("keeps the table in a labelled scroll region", async () => {
    route(api, { anchals: [anchalRow()] });
    await shown();

    expect(screen.getByLabelText("Anchal-wise performance table").contains(table())).toBe(true);
  });

  it("clears the time of its figures when there is nothing to show", async () => {
    const onStamp = vi.fn();
    route(api, { anchals: [anchalRow()] });
    await shown("en", onStamp);
    await waitFor(() => expect(onStamp).toHaveBeenLastCalledWith("2026-11-20T05:00:00.000Z"));
    await userEvent.setup().click(screen.getByRole("button", { name: "Custom" }));

    fireEvent.change(screen.getByLabelText("From date"), { target: { value: addDays(today, -5) } });
    fireEvent.change(screen.getByLabelText("To date"), { target: { value: addDays(today, -10) } });

    await waitFor(() => expect(onStamp).toHaveBeenLastCalledWith(""));
  });
});
