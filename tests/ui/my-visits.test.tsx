// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Language } from "../../src/client/i18n";
import MyVisits from "../../src/client/pages/MyVisits";
import type { FieldVisitView } from "../../src/shared/types";

const listVisits = vi.hoisted(() => vi.fn());
vi.mock("../../src/client/field-visits", () => ({ listVisits }));

function visit(overrides: Partial<FieldVisitView> = {}): FieldVisitView {
  return {
    id: "v1",
    visitDate: "2026-11-19",
    visitTime: "10:30",
    officeId: 3,
    ward: 24,
    serviceId: 9,
    gps: { latitude: 23.3441, longitude: 85.3096, accuracyMetres: 18, capturedAt: "2026-11-19T05:00:00.000Z" },
    issueAction: "Fogging done along the main lane.\nTwo bylanes still pending.",
    officerId: "off-1",
    officerName: "A. Kumar",
    officerDesignation: "Junior Engineer",
    receivedAt: "2026-11-19T05:01:00.000Z",
    voidedAt: null,
    voidReason: null,
    ...overrides,
  };
}

function renderList(lang: "en" | "hi" = "en", officerId = "off-1") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Language.Provider value={lang}>
        <MyVisits officerId={officerId} />
      </Language.Provider>
    </QueryClientProvider>,
  );
  return client;
}

beforeEach(() => {
  cleanup();
  listVisits.mockReset();
});

describe("MyVisits", () => {
  it("lists a visit with its ward, activity and first line of the observation", async () => {
    listVisits.mockResolvedValue({ rows: [visit()], total: 1 });
    renderList();
    expect(await screen.findByText(/Fogging done along the main lane\./)).toBeTruthy();
    expect(screen.getByText(/Ward 24/)).toBeTruthy();
    // Exact match: the activity label, not the observation that mentions fogging.
    expect(screen.getByText("Fogging")).toBeTruthy();
  });

  it("shows where the visit was made with a link that opens it in Google Maps", async () => {
    listVisits.mockResolvedValue({
      rows: [visit({ gps: { latitude: 23.37412, longitude: 85.33891, accuracyMetres: 400, capturedAt: "2026-11-19T03:00:00.000Z" } })],
      total: 1,
    });
    renderList();
    const row = await screen.findByTestId("visit-v1");
    expect(within(row).getByText(/23\.37412, 85\.33891/)).toBeTruthy();
    const link = within(row).getByRole("link", { name: /ward 24/i }) as HTMLAnchorElement;
    expect(link.getAttribute("href")).toBe("https://maps.google.com/?q=23.37412,85.33891");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(link.textContent).toBe("Open in Google Maps");
    expect(within(row).queryByText(/verif/i)).toBeNull();
  });

  it("labels the map link in Hindi", async () => {
    listVisits.mockResolvedValue({ rows: [visit()], total: 1 });
    renderList("hi");
    const row = await screen.findByTestId("visit-v1");
    const link = within(row).getByRole("link");
    expect(link.textContent).toBe("गूगल मैप्स में खोलें");
    expect(link.getAttribute("aria-label")).toBe("गूगल मैप्स में खोलें — वार्ड 24, 2026-11-19 10:30");
  });

  it("says no location was recorded when the coordinates are absent or unusable", async () => {
    listVisits.mockResolvedValue({
      rows: [
        visit({ id: "zero", gps: { latitude: 0, longitude: 0, accuracyMetres: 5, capturedAt: "2026-11-19T05:00:00.000Z" } }),
        visit({ id: "nan", gps: { latitude: Number.NaN, longitude: 85.3, accuracyMetres: 5, capturedAt: "2026-11-19T05:00:00.000Z" } }),
        visit({ id: "nanlon", gps: { latitude: 23.3, longitude: Number.NaN, accuracyMetres: 5, capturedAt: "2026-11-19T05:00:00.000Z" } }),
        visit({ id: "inf", gps: { latitude: Number.POSITIVE_INFINITY, longitude: 85.3, accuracyMetres: 5, capturedAt: "2026-11-19T05:00:00.000Z" } }),
        visit({ id: "none", gps: undefined as unknown as FieldVisitView["gps"] }),
        visit({ id: "ok" }),
      ],
      total: 6,
    });
    renderList();
    for (const id of ["zero", "nan", "nanlon", "inf", "none"]) {
      const row = await screen.findByTestId(`visit-${id}`);
      expect(within(row).getByText("No location recorded")).toBeTruthy();
      expect(within(row).queryByRole("link")).toBeNull();
      expect(within(row).queryByText(/±/)).toBeNull();
    }
    const ok = screen.getByTestId("visit-ok");
    expect(within(ok).getByText(/23\.34410, 85\.30960/)).toBeTruthy();
    expect(within(ok).getByRole("link")).toBeTruthy();
  });

  // Only a reading of exactly 0,0 is absent. A single zero is a real coordinate
  // (on the equator or the prime meridian) and must keep its link.
  it("keeps the link when only one coordinate is zero", async () => {
    const at = "2026-11-19T05:00:00.000Z";
    listVisits.mockResolvedValue({
      rows: [
        visit({ id: "lat0", gps: { latitude: 0, longitude: 85.3, accuracyMetres: 5, capturedAt: at } }),
        visit({ id: "lon0", gps: { latitude: 23.3, longitude: 0, accuracyMetres: 5, capturedAt: at } }),
      ],
      total: 2,
    });
    renderList();
    const lat0 = within(await screen.findByTestId("visit-lat0"));
    const lon0 = within(screen.getByTestId("visit-lon0"));
    expect(lat0.getByRole("link").getAttribute("href")).toBe("https://maps.google.com/?q=0,85.3");
    expect(lon0.getByRole("link").getAttribute("href")).toBe("https://maps.google.com/?q=23.3,0");
    expect(lat0.queryByText("No location recorded")).toBeNull();
    expect(lon0.queryByText("No location recorded")).toBeNull();
  });

  it("writes a tiny coordinate into the link without exponent notation", async () => {
    listVisits.mockResolvedValue({
      rows: [visit({ gps: { latitude: 0.0000001, longitude: 85, accuracyMetres: 5, capturedAt: "2026-11-19T05:00:00.000Z" } })],
      total: 1,
    });
    renderList();
    const link = within(await screen.findByTestId("visit-v1")).getByRole("link");
    expect(link.getAttribute("href")).toBe("https://maps.google.com/?q=0.0000001,85");
  });

  it("strikes through a voided visit and gives the reason", async () => {
    listVisits.mockResolvedValue({
      rows: [visit({ voidedAt: "2026-11-19T07:00:00.000Z", voidReason: "Filed against the wrong ward" })],
      total: 1,
    });
    renderList();
    const row = await screen.findByTestId("visit-v1");
    expect(row.hasAttribute("data-voided")).toBe(true);
    expect(screen.getByText(/filed against the wrong ward/i)).toBeTruthy();
  });

  it("says plainly when there is nothing yet", async () => {
    listVisits.mockResolvedValue({ rows: [], total: 0 });
    renderList();
    expect(await screen.findByText(/no visits recorded/i)).toBeTruthy();
  });

  it("reports a failure to load instead of showing an empty list", async () => {
    listVisits.mockRejectedValue(new Error("network"));
    renderList();
    expect(await screen.findByText(/could not load/i)).toBeTruthy();
  });

  it("renders in Hindi", async () => {
    listVisits.mockResolvedValue({ rows: [], total: 0 });
    renderList("hi");
    expect(await screen.findByText(/कोई निरीक्षण दर्ज नहीं/)).toBeTruthy();
  });
});

describe("MyVisits — days", () => {
  it("puts each visit under its own day, with that day's count", async () => {
    listVisits.mockResolvedValue({ rows: [visit(), visit({ id: "v2" }), visit({ id: "v3", visitDate: "2026-11-12" })], total: 3 });
    renderList();
    const first = await screen.findByRole("region", { name: "19 Nov 2026" });
    const second = screen.getByRole("region", { name: "12 Nov 2026" });
    expect(within(first).getAllByRole("listitem")).toHaveLength(2);
    expect(within(first).getByText("2 visits")).toBeTruthy();
    expect(within(second).getByTestId("visit-v3")).toBeTruthy();
    expect(within(second).getByText("1 visit")).toBeTruthy();
    expect(screen.queryByText(/^Showing/)).toBeNull();
  });

  it("pages through more visits than the server sends at once, and says which are shown", async () => {
    listVisits.mockImplementation(async ({ page }) => ({ rows: page === 2 ? [visit({ id: "v51" })] : Array.from({ length: 50 }, (_, i) => visit({ id: `v${i + 1}` })), total: 51 }));
    renderList();
    expect(await screen.findByText("Showing visits 1 to 50 of 51.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Previous" }) as HTMLButtonElement).disabled).toBe(true);
    await userEvent.setup().click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByTestId("visit-v51")).toBeTruthy();
    expect(screen.getByText("Showing visits 51 to 51 of 51.")).toBeTruthy();
    expect(screen.queryByTestId("visit-v1")).toBeNull();
    expect((screen.getByRole("button", { name: "Next" }) as HTMLButtonElement).disabled).toBe(true);
    expect(document.activeElement?.textContent).toBe("Visit history");
  });
});

describe("MyVisits — review findings", () => {
  it("caches under the signed-in officer, so another officer's session cannot read it", async () => {
    listVisits.mockResolvedValue({ rows: [visit()], total: 1 });
    const client = renderList("en", "off-7");
    await screen.findByTestId("visit-v1");
    const keys = client.getQueryCache().findAll().map((entry) => entry.queryKey);
    expect(keys.some((key) => key.includes("off-7"))).toBe(true);
  });
});

describe("MyVisits — service details", () => {
  const eight = { vehicleLabour: "Truck 12 with 3 labour", street: "Main Rd, Kadru", wasteType: "dry", quantityKg: 420 };

  it("lists a service 8 visit's four details, labelled, in the definition's order", async () => {
    listVisits.mockResolvedValue({ rows: [visit({ serviceId: 8, details: eight })], total: 1 });
    renderList();
    const row = await screen.findByTestId("visit-v1");
    const box = within(row).getByTestId("visit-details");
    const labels = Array.from(box.querySelectorAll("dt")).map((n) => n.textContent);
    expect(labels).toEqual(["Vehicle & labour", "Street / lane", "Waste type", "Quantity (kg)"]);
    const values = Array.from(box.querySelectorAll("dd")).map((n) => n.textContent);
    expect(values).toEqual(["Truck 12 with 3 labour", "Main Rd, Kadru", "Dry", "420"]);
  });

  it("shows the details in Hindi, including the option's Hindi name", async () => {
    listVisits.mockResolvedValue({ rows: [visit({ serviceId: 8, details: eight })], total: 1 });
    renderList("hi");
    const box = within(await screen.findByTestId("visit-v1")).getByTestId("visit-details");
    expect(Array.from(box.querySelectorAll("dt")).map((n) => n.textContent)).toContain("कचरे का प्रकार");
    expect(Array.from(box.querySelectorAll("dd")).map((n) => n.textContent)).toContain("सूखा");
  });

  it.each([
    ["null", null],
    ["absent", undefined],
    ["an empty object", {}],
    ["only blanks", { street: "", vehicleLabour: "  " }],
  ])("renders a visit whose details are %s with no section and no placeholder", async (_name, details) => {
    listVisits.mockResolvedValue({ rows: [visit({ serviceId: 8, details: details as FieldVisitView["details"] })], total: 1 });
    renderList();
    const row = await screen.findByTestId("visit-v1");
    expect(within(row).queryByTestId("visit-details")).toBeNull();
    expect(row.querySelector("dl")).toBeNull();
    expect(within(row).queryByText(/^(—|-|n\/a|none|not recorded)$/i)).toBeNull();
    // The rest of the row is intact.
    expect(within(row).getByText("Fogging done along the main lane.")).toBeTruthy();
  });

  // CHOICE: a stored key the service no longer defines is SHOWN, after the defined
  // ones, under its raw key. A person typed that value; a later edit to the field
  // list must not make it vanish from the record.
  it("still shows a value whose key the service no longer defines, after the defined ones", async () => {
    listVisits.mockResolvedValue({
      rows: [visit({ serviceId: 8, details: { retiredField: "Left by the old form", street: "Main Rd" } })],
      total: 1,
    });
    renderList();
    const box = within(await screen.findByTestId("visit-v1")).getByTestId("visit-details");
    expect(Array.from(box.querySelectorAll("dt")).map((n) => n.textContent)).toEqual(["Street / lane", "retiredField"]);
    expect(within(box).getByText("Left by the old form")).toBeTruthy();
  });

  // The unit lives in the key. A figure filed under the key a unit used to have
  // keeps that key, and is shown under it, never under the label of the key that
  // replaced it: 420 filed as kilograms must not read "Quantity (tonnes)".
  it("shows a figure filed under a key that has since been replaced under its old key, not the new label", async () => {
    listVisits.mockResolvedValue({
      rows: [visit({ serviceId: 8, details: { quantity: 420, quantityKg: 12 } })],
      total: 1,
    });
    renderList();
    const box = within(await screen.findByTestId("visit-v1")).getByTestId("visit-details");
    const rows = Array.from(box.querySelectorAll("dt")).map((n) => [n.textContent, n.nextElementSibling?.textContent]);
    expect(rows).toEqual([["Quantity (kg)", "12"], ["quantity", "420"]]);
  });

  it("shows a select value it has no option for as it was stored", async () => {
    listVisits.mockResolvedValue({ rows: [visit({ serviceId: 8, details: { wasteType: "hazardous" } })], total: 1 });
    renderList();
    expect(within(await screen.findByTestId("visit-v1")).getByText("hazardous")).toBeTruthy();
  });

  it("looks the labels up by the visit's own service", async () => {
    listVisits.mockResolvedValue({
      rows: [visit({ id: "a", serviceId: 15, details: { reportingOfficer: "R. Singh", areaCutSqMetres: 90 } }), visit({ id: "b", serviceId: 8, details: eight })],
      total: 2,
    });
    renderList();
    const a = within(await screen.findByTestId("visit-a")).getByTestId("visit-details");
    expect(a.textContent).toContain("Reporting officer");
    expect(a.textContent).not.toContain("Waste type");
    expect(within(screen.getByTestId("visit-b")).getByTestId("visit-details").textContent).toContain("Waste type");
  });



  it("shows details on a voided row too, which stays struck through", async () => {
    listVisits.mockResolvedValue({
      rows: [visit({ serviceId: 8, details: eight, voidedAt: "2026-11-19T07:00:00.000Z", voidReason: "Wrong ward" })],
      total: 1,
    });
    renderList();
    const row = await screen.findByTestId("visit-v1");
    expect(row.hasAttribute("data-voided")).toBe(true);
    expect(within(row).getByTestId("visit-details")).toBeTruthy();
  });
});
