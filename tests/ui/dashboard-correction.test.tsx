// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import CollectionSection from "../../src/client/pages/dashboard/CollectionSection";
import ServiceSection from "../../src/client/pages/dashboard/ServiceSection";
import TrendSection from "../../src/client/pages/dashboard/TrendSection";
import services from "../../src/shared/services.json";
import { dayRow, renderWithin, route, serviceRow } from "./dashboard-harness";
import { DASHBOARD_IDS, LICENCE_PART_IDS, PART_IDS, dashboardNameOf, servicePosition } from "./service-position";

const api = vi.hoisted(() => vi.fn());
vi.mock("../../src/client/api", () => ({ api }));

const HEADING = 7;
const LICENCE_HEADING = 24;
const nameOf = (id: number, lang: "en" | "hi") => { const s = services.find((x) => x.id === id)!; return dashboardNameOf(id, lang, lang === "hi" ? s.name : s.en); };
const table = () => screen.getByRole("table");
const bodyRows = () => Array.from(table().querySelectorAll("tbody tr"));
const cells = (row: Element) => Array.from(row.querySelectorAll("td")).map((td) => td.textContent!.trim());
const totalRow = () => table().querySelector("tfoot tr")!;

// A distinct figure in every row, so a row that is dropped or counted twice changes the totals.
const figures = DASHBOARD_IDS.map((id, i) =>
  serviceRow(id, { received: 100 + i * 7, completed: 40 + i * 3, pending: 5 + i, amountPaise: (i + 1) * 12345 }));

beforeEach(() => { api.mockReset(); });
afterEach(() => cleanup());

describe("the dashboard and data correction", () => {
  it("lists the four parts as four rows, numbered under 04, and no row for the heading", async () => {
    route(api, { services: figures });
    renderWithin(<ServiceSection />);
    await waitFor(() => expect(bodyRows().length).toBe(DASHBOARD_IDS.length));

    expect(bodyRows().map((row) => cells(row)[0])).toEqual(DASHBOARD_IDS.map(servicePosition));
    expect(bodyRows().map((row) => cells(row)[0]).slice(3, 7)).toEqual(["04.1", "04.2", "04.3", "04.4"]);
    expect(bodyRows().map((row) => cells(row)[1]).some((text) => text.includes(nameOf(HEADING, "en")))).toBe(false);
    PART_IDS.forEach((id, i) => expect(cells(bodyRows()[3 + i])[1]).toContain(nameOf(id, "en")));
  });

  it("lists the three licence parts as rows 07.1 to 07.3, and no row for the licence heading", async () => {
    route(api, { services: figures });
    renderWithin(<ServiceSection />);
    await waitFor(() => expect(bodyRows().length).toBe(DASHBOARD_IDS.length));

    expect(bodyRows().map((row) => cells(row)[0]).slice(9, 12)).toEqual(["07.1", "07.2", "07.3"]);
    LICENCE_PART_IDS.forEach((id, i) => expect(cells(bodyRows()[9 + i])[1]).toContain(nameOf(id, "en")));
    expect(bodyRows().map((row) => cells(row)[1]).some((text) => text.includes(nameOf(LICENCE_HEADING, "en")))).toBe(false);
  });

  it("names the three licence rows in Hindi from the service master, and they carry no amount", async () => {
    route(api, { services: figures });
    renderWithin(<ServiceSection />, "hi");
    await waitFor(() => expect(bodyRows().length).toBe(DASHBOARD_IDS.length));

    LICENCE_PART_IDS.forEach((id, i) => {
      expect(nameOf(id, "hi")).not.toBe(nameOf(id, "en"));
      expect(cells(bodyRows()[9 + i])[1]).toContain(nameOf(id, "hi"));
      expect(cells(bodyRows()[9 + i])[6]).toBe("");
    });
  });

  it("names the four rows in Hindi from the service master", async () => {
    route(api, { services: figures });
    renderWithin(<ServiceSection />, "hi");
    await waitFor(() => expect(bodyRows().length).toBe(DASHBOARD_IDS.length));

    PART_IDS.forEach((id, i) => {
      expect(nameOf(id, "hi")).not.toBe(nameOf(id, "en"));
      expect(cells(bodyRows()[3 + i])[1]).toContain(nameOf(id, "hi"));
    });
  });

  it("offers the four parts in the trend filter and not the Collection one, and neither lists the heading", async () => {
    route(api, { days: [dayRow("2026-11-20", { received: 1, completed: 1, amountPaise: 100 })] });
    for (const [Section, ready, offered] of [
      [CollectionSection, () => document.querySelectorAll("[data-bar]").length, false],
      [TrendSection, () => document.querySelectorAll("polyline[data-line]").length, true],
    ] as const) {
      renderWithin(<Section />);
      await waitFor(() => expect(ready()).toBeGreaterThan(0));
      const labels = Array.from((screen.getByLabelText("Service") as HTMLSelectElement).options).map((o) => o.textContent);

      for (const id of PART_IDS) expect(labels.includes(`${servicePosition(id)} · ${nameOf(id, "en")}`)).toBe(offered);
      expect(labels.some((text) => text!.includes(nameOf(HEADING, "en")))).toBe(false);
      cleanup();
    }
  });

  it("offers the three licence parts in the trend filter and not the Collection one, and neither lists the licence heading", async () => {
    route(api, { days: [dayRow("2026-11-20", { received: 1, completed: 1, amountPaise: 100 })] });
    for (const [Section, ready, offered] of [
      [CollectionSection, () => document.querySelectorAll("[data-bar]").length, false],
      [TrendSection, () => document.querySelectorAll("polyline[data-line]").length, true],
    ] as const) {
      renderWithin(<Section />);
      await waitFor(() => expect(ready()).toBeGreaterThan(0));
      const labels = Array.from((screen.getByLabelText("Service") as HTMLSelectElement).options).map((o) => o.textContent);

      for (const id of LICENCE_PART_IDS) expect(labels.includes(`${servicePosition(id)} · ${nameOf(id, "en")}`)).toBe(offered);
      expect(labels.some((text) => text!.includes(nameOf(LICENCE_HEADING, "en")))).toBe(false);
      cleanup();
    }
  });

  it("totals the fifteen rows' received, disposed and amount", async () => {
    route(api, { services: figures });
    renderWithin(<ServiceSection />);
    await waitFor(() => expect(bodyRows().length).toBe(DASHBOARD_IDS.length));

    // The queue totals add what the rows that keep a queue show; the collection total adds the amount of all fifteen.
    const column = (index: number) => bodyRows().reduce((n, row) => n + Number(cells(row)[index].replace(/[^0-9.]/g, "") || 0), 0);
    const total = cells(totalRow());
    expect(bodyRows()).toHaveLength(15);
    expect(Number(total[2].replace(/,/g, ""))).toBe(column(2));
    expect(Number(total[3].replace(/,/g, ""))).toBe(column(3));
    expect(Number(total[6].replace(/[^0-9.]/g, ""))).toBeCloseTo(figures.reduce((n, r) => n + r.amountPaise, 0) / 100, 2);
    // The four parts really do contribute: their rows carry figures.
    PART_IDS.forEach((_, i) => expect(Number(cells(bodyRows()[3 + i])[2])).toBeGreaterThan(0));
  });
});
