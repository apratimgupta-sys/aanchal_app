# Opening-Balances Screen Implementation Plan

**Goal:** A clerk sees only the 12 boxes that count, understands what each one means, cannot save a wrong number by accident, and is told in plain words what to do when something fails.

**Architecture:** Frontend only, except Task 7. The screen lists the queue services the daily entry collects and sends zeros for everything else, so the request the server receives keeps its shape (32 services, three figures each). A review step replaces the tick-box as the gate before the permanent save.

**Tech Stack:** React 19, TypeScript, react-hook-form, zod, Vitest, Playwright.

**Spec:** the audit in section 1 and the design in section 2 of this file.

## Global Constraints

- No API or database change. The backend changes only in Task 7. `PUT /office/setup` still carries `requestId, expectedVersion: null, startDate, balances (32), reason: null`.
- The 12 services are derived (`DAILY_SERVICES.filter(movesPendingBalance)`), never a typed list of ids.
- Numbering and names match the daily form: `displayNumber()` and `dashboardName()`.
- Every string has English and Hindi. New Hindi is a draft until RMC's reader approves it (Appendix A).
- The same payload sent again reuses its `requestId`, so a retry after a lost reply is safe.
- Works at 390 px wide with no sideways scroll. Hindi keeps the shared leading classes.
- Commits, code comments and documents carry no tool or assistant credit.

## Review Focus

1. A box cleared or never filled: refused, with "type 0 if nothing is pending"; never saved as 0. (Task 2)
2. Typing into a box, or scrolling the page over it: the number is exactly what was typed. (Task 2)
3. The reply is lost although the server saved: the retry succeeds and does not alarm the clerk. (Task 4)
4. Another person of the same Anchal saved first: the clerk is taken onward, not left at a dead end. (Task 4)
5. The session ends mid-form: the clerk can still read the numbers and is told to sign in again. (Task 4)

---

## 1. Audit: what the screen does today

Checked in Chromium on commit 828536e with controlled server replies. "Bad" rows are fixed by the task named.

| # | Case | What happens now | Verdict | Task |
|---|---|---|---|---|
| 1 | Nothing typed, box ticked, Save | Saved permanently as all zeros; no question asked | Bad | 2, 3 |
| 2 | Click a box and type 12 | The box holds a 0 already; the click landed before it and the result was **120**, which saved | Bad | 2 |
| 3 | Mouse wheel over a focused box | 12 became 11 with no sign | Bad | 2 |
| 4 | `1e5` typed | Saved as 100,000 | Bad | 2 |
| 5 | Box cleared | Refused, focus moves to it: "Enter a whole number from 0 to 1,000,000,000" | Works; does not say to type 0 | 2 |
| 6 | Negative, decimal, too large | Refused with a clear message beside the box | Good | keep |
| 7 | When errors appear | Only after Save, never on leaving the box | Weak | 2 |
| 8 | Several errors | One general line at the page bottom; no count or list | Weak | 2 |
| 9 | Server names a wrong box | Message is placed on the box, about 1,400 px above the view; page does not move | Bad | 4 |
| 10 | Server names something unknown | "Please correct the highlighted fields" with nothing highlighted | Bad | 4 |
| 11 | Already saved by someone else (409) | "...already been set and cannot be changed"; stays on the form with no way on; English only in Hindi mode | Bad | 4 |
| 12 | No internet | "Failed to fetch"; English only | Bad | 4 |
| 13 | Server fault (500, 502) | "Request failed (500)"; English only | Bad | 4 |
| 14 | Session ended (401) | "Please sign in" with no button to do it | Bad | 4 |
| 15 | Page reloaded with numbers typed | All numbers lost, no warning | Bad | 5 |
| 16 | Number changed after ticking confirm | Tick stays on | Bad | 3 |
| 17 | Save is greyed out | Nothing says why; the "please confirm" message can never show | Bad | 3 |
| 18 | "This can be done only once" | Not said anywhere on the page | Bad | 1, 3 |
| 19 | Which Anchal is this? | Not shown | Bad | 5 |
| 20 | Language and Sign out | Neither is on this page | Bad | 5 |
| 21 | Double click on Save | One request only | Good | keep |
| 22 | Screen reader | Boxes are called "5 service"; errors are not tied to the box | Bad | 2 |
| 23 | Phone | About 8,000 px tall | Bad | 1 |
| 24 | 96 boxes, 12 used | See the 23 December audit | Bad | 1 |

## 2. Design

**Step 1, enter:**

```
RMC | Anchal 6                                   [हिन्दी] [Sign out]
Set opening balances                                    Step 1 of 2
Enter the work already pending in your office at the start of the
first reporting day. The portal adds to it every day after that.
! You can save this only once. It cannot be changed afterwards.

First reporting day  [23-12-2026]
Entries cannot be filed for any day before this.

No.   Service                                       Pending at start
01    New Holding Application Reporting (SAF)               [    45]
...
04.1  Data Correction Application: Holding App. (SAF)       [      ]
        Enter a number. Type 0 if nothing is pending.
...
8 of 12 filled                                   [Review numbers]
```

**Step 2, review:**

```
Check before saving                                     Step 2 of 2
Anchal 6 | First reporting day 23-12-2026 | Total pending 312
01   New Holding Application Reporting (SAF)                     45
...  (all 12, zeros shown as 0)
! After saving, these numbers cannot be changed.
[Go back and edit]                              [Save permanently]
```

Choices made: boxes start **empty**, so a zero is always typed on purpose; Review is always clickable and explains what is missing; the tick-box goes, because the review step does its job better; the start date keeps today as its default and is repeated in the review.

---

### Task 1: List only the services that count

**Files:**
- Modify: `src/domain/daily-entry-order.ts`, `src/client/pages/InitialBalances.tsx`
- Create: `src/domain/opening-balances.ts`
- Test: `tests/domain/opening-balances.test.ts`, `tests/ui/initial-balances.test.tsx`

**Interfaces:**
- Produces: `OPENING_SERVICES: readonly Service[]` (from `daily-entry-order.ts`); `fullBalances(pending: ReadonlyMap<number, number>): OpeningBalance[]` where `type OpeningBalance = { serviceId: number; opening: Balances }`.

- [x] **Step 1: Write the failing domain tests**

```ts
it("lists the 12 queue services in the daily form's order", () => {
  expect(OPENING_SERVICES.map((s) => s.id)).toEqual([1, 3, 4, 26, 27, 28, 29, 11, 12, 30, 31, 32]);
  expect(OPENING_SERVICES.map((s) => displayNumber(s.id))).toEqual(
    ["01", "02", "03", "04.1", "04.2", "04.3", "04.4", "05", "06", "07.1", "07.2", "07.3"]);
});
it("sends every service in the master, zero wherever the screen does not ask", () => {
  const all = fullBalances(new Map([[1, 45], [26, 3]]));
  expect(all.map((b) => b.serviceId)).toEqual(services.map((s) => s.id));
  expect(all[0].opening).toEqual({ service: 45, complaints: 0, field: 0 });
  expect(all[25].opening).toEqual({ service: 3, complaints: 0, field: 0 });
  expect(all[6].opening).toEqual({ service: 0, complaints: 0, field: 0 });
});
```

- [x] **Step 2: Run** `npx vitest run tests/domain/opening-balances.test.ts`. Expected: FAIL, module not found.
- [x] **Step 3: Implement** `OPENING_SERVICES` as `DAILY_SERVICES.filter((s) => movesPendingBalance(s.id))` and `fullBalances`. `fullBalances` throws on an id that is not in `OPENING_SERVICES`.
- [x] **Step 4: Render the table from `OPENING_SERVICES`** with three columns: No., Service (`dashboardName`), Pending at start. Form state holds one value per listed service. Submit through `fullBalances`. Replace the intro and add the "only once" `Notice` with `role="note"`, wording as in section 2.
- [x] **Step 5: Update the UI test:** 12 boxes, no "Fogging", "Holding Tax" or bare "Data Correction Application Reporting" row; the PUT body still has 32 balances.
- [x] **Step 6: Run** `npx vitest run tests/domain tests/ui/initial-balances.test.tsx`. Expected: PASS.
- [x] **Step 7: Commit** `feat: opening balances asks only for the 12 services that keep a queue`

### Task 2: Empty boxes, wrong values and messages

**Files:**
- Modify: `src/domain/opening-balances.ts`, `src/client/pages/InitialBalances.tsx`, `src/client/i18n.tsx`
- Test: `tests/domain/setup-schema.test.ts`, `tests/ui/initial-balances.test.tsx`

**Interfaces:**
- Produces: `parsePending(raw: string): { value: number } | { error: string }`; `balanceSchema` now takes `{ date: string; pending: string[] }` (12 strings).

- [x] **Step 1: Write the failing tests**

```ts
it.each([
  ["", "Enter a number. Type 0 if nothing is pending."],
  ["   ", "Enter a number. Type 0 if nothing is pending."],
  ["-4", "Use digits only, for example 25"],
  ["2.5", "Use digits only, for example 25"],
  ["1e5", "Use digits only, for example 25"],
  ["1,250", "Use digits only, for example 25"],
  ["1000000001", "Enter a number up to 1,000,000,000"],
])("refuses %j", (raw, error) => expect(parsePending(raw)).toEqual({ error }));
it.each([["0", 0], [" 12 ", 12], ["007", 7], ["1000000000", 1_000_000_000]])(
  "accepts %j", (raw, value) => expect(parsePending(raw)).toEqual({ value }));
```

UI tests, by name:
  - `starts every box empty and says 0 of 12 filled`
  - `shows the message on leaving an empty box, not while typing`
  - `Review with three bad boxes says "3 boxes need attention", lists the three services as links, and focuses the first`
  - `clears a box's message as soon as its value is valid`
  - `names each box by its service and ties its error with aria-describedby`

- [x] **Step 2: Run** both files. Expected: FAIL.
- [x] **Step 3: Implement.** Box is `type="text" inputMode="numeric" autoComplete="off"`, so the wheel, arrow keys and `1e5` cannot alter it. `useForm({ mode: "onTouched" })`. `aria-label` is `dashboardName(id, lang)`. The error list sits directly above the Review button with `role="alert"`; each link focuses its box.
- [x] **Step 4: Add the Hindi** for each message to `runtimeHindi` (Appendix A) and a test that every message `parsePending` can return has a Hindi entry.
- [x] **Step 5: Run** `npx vitest run tests/domain tests/ui/initial-balances.test.tsx`. Expected: PASS.
- [x] **Step 6: Commit** `feat: opening balances refuses blanks and says exactly what to type`

### Task 3: Review before the permanent save

**Files:**
- Create: `src/client/pages/OpeningReview.tsx`
- Modify: `src/client/pages/InitialBalances.tsx`
- Test: `tests/ui/initial-balances.test.tsx`

**Interfaces:**
- Consumes: `OPENING_SERVICES`, `fullBalances`, `parsePending`.
- Produces: `OpeningReview({ officeId, startDate, pending, saving, error, onBack, onSave })`, with `pending: ReadonlyMap<number, number>` and `error: ReactNode`.
- `InitialBalances` gains the prop `officeId: number`.

- [x] **Step 1: Write the failing tests**, by name:
  - `Review sends nothing and shows Anchal, date, all 12 numbers and the total`
  - `Go back and edit returns to the form with every number intact`
  - `Save permanently sends one request, also on a double click`
  - `with every number 0 the review says "All 12 services are 0. Save only if nothing is pending."`
  - `focus moves to the review heading, and back to the Review button on return`
- [x] **Step 2: Run.** Expected: FAIL.
- [x] **Step 3: Implement.** Remove the tick-box and the `confirmed` field. While saving, both buttons are disabled and Save reads "Saving…". Dates show as DD-MM-YYYY.
- [x] **Step 4: Run.** Expected: PASS.
- [x] **Step 5: Commit** `feat: opening balances are reviewed before the one permanent save`

### Task 4: Say what to do when saving fails

**Files:**
- Create: `src/client/setup-failure.ts`
- Modify: `src/client/pages/InitialBalances.tsx`, `src/client/field-errors.ts`, `src/client/i18n.tsx`
- Test: `tests/ui/setup-failure.test.ts`, `tests/ui/initial-balances.test.tsx`

**Interfaces:**
- Produces: `setupFailure(error: unknown): { kind: "alreadySaved" | "signedOut" | "offline" | "server" | "refused"; message: string }`.

| Server or network result | kind | Message | Button |
|---|---|---|---|
| 409 whose message starts "Opening balances have already been set" | alreadySaved | Opening balances for this Anchal are already saved. | Continue to Today's Entry (calls `onSaved`) |
| 401 | signedOut | Your session has ended. Note your numbers, then sign in again. | Sign in again (calls `onSaved`, which re-reads the session) |
| Not a `RequestError` | offline | No connection. Your numbers are still here. Check the internet and press Save again. | Save permanently |
| 500 and above | server | The portal could not save just now. Your numbers are still here. Try again in a minute. | Save permanently |
| Anything else | refused | The server's message through `runtimeText` | Go back and edit |

- [x] **Step 1: Write the failing tests:** one per table row for `setupFailure`, plus these UI tests:
  - `a server error on service 4 returns to the form, focuses that box and shows its message`
  - `a server error on a service the screen does not list shows the server's message, never "highlighted fields"`
  - `after a lost reply, Save again reuses the request id`
  - `each failure reads in Hindi when the page is in Hindi`
- [x] **Step 2: Run.** Expected: FAIL.
- [x] **Step 3: Implement.** `setupErrorTarget` maps `balances[i].opening.service` from the 32-row index to the listed box, or `null`. The message stays on the page; drop the toast on failure so one problem shows once.
- [x] **Step 4: Run.** Expected: PASS.
- [x] **Step 5: Commit** `feat: opening balances explains each failed save and offers the next step`

### Task 5: Header, language, sign out and unsaved numbers

**Files:**
- Modify: `src/client/App.tsx`, `src/client/components/AppShell.tsx`, `src/client/pages/InitialBalances.tsx`
- Test: `tests/ui/setup-shell.test.tsx`

**Interfaces:**
- `InitialBalances` gains `onDirtyChange: (dirty: boolean) => void`, wired to the existing `setEntryDirty`.

- [x] **Step 1: Write the failing tests**, by name:
  - `the setup page shows Anchal 6, the language button and Sign out, and no entry tabs`
  - `switching language keeps every typed number`
  - `Sign out with numbers typed asks first; with none typed it does not`
  - `reload warns while numbers are unsaved and stops warning after a save`
- [x] **Step 2: Run.** Expected: FAIL.
- [x] **Step 3: Implement.** Render the setup page inside `AppShell` with `items={[]}`; omit the `nav` element when there are no items. Share the existing sign-out handler rather than copying it. Add a `beforeunload` listener only while dirty.
- [x] **Step 4: Run** `npm test && npm run typecheck && npm run build`. Expected: all pass.
- [x] **Step 5: Commit** `feat: the opening-balances page names the Anchal and offers language and sign out`

### Task 6: Browser checks, handover note and training guide

**Files:**
- Modify: `tests/browser/design.spec.ts`, `tests/browser/daily-form-live.spec.ts`, `docs/handover/go-live-operational-checks.md`
- Deliver: the frontend patch and the corrected training guide PDF

- [x] **Step 1: Update the browser specs** to fill 12 boxes, review and save. In the live spec drop the openings for 2, 5 and 8 from `OPENING`, and change the expected openings of services 2 and 5 from 11 and 9 to 0.
- [x] **Step 2: Add a browser test** at 1280 and 390 px that clicks the middle of a box, types `12`, scrolls the wheel over it, and expects `12`; and expects no sideways scroll.
- [x] **Step 3: Run the live spec** on a freshly provisioned stack. Expected: PASS, a second save gives 409, and the dashboard pending equals the review total.
- [x] **Step 4: Repeat the 24 audit rows** in section 1 and record the new result beside each.
- [x] **Step 5: Update the handover note:** remove the known gap about the setup screen; record that zeros are sent for the other 20 services, so a service brought back later starts at 0.
- [x] **Step 6: Correct the training guide:** new setup screenshots, 12 services instead of 32, the review step, and the role manager's section number on page 3 (5, not 6).
- [x] **Step 7: Commit**, then deliver the patch to the user's machine. Do not push or deploy.

### Task 7: Let older pending work be disposed

Added on 23 December after the decision that a day's disposals may include older work.

**Files:** `MonitoringRules.cs`, `MonitoringService.cs` (backend); `entry-rules.ts`, `DailyEntry.tsx`, `i18n.tsx`, both dashboard tables (frontend).

- [x] The limit is opening pending plus the day's received, on create and on correction, enforced by the ledger.
- [x] The refusal gives the limit beside the Disposed box, in both languages.
- [x] A save that would leave a later day below zero is refused, naming that day.
- [x] The dashboard says that Disposal % can pass 100.

---

## Before release: Anchals that have already saved

Read only. Run on the production database; a non-zero "lost" column means that Anchal typed numbers that no screen shows.

```sql
SELECT o."Code" AS anchal, s."EffectiveDate" AS start_date, s."LockedAt"::date AS saved_on,
  SUM(b."Count") FILTER (WHERE b."Kind"='Service' AND b."ItemKey" IN ('1','3','4','11','12','26','27','28','29','30','31','32')) AS counted,
  SUM(b."Count") FILTER (WHERE b."Kind"='Service' AND b."ItemKey"='7')  AS lost_on_07_data_correction,
  SUM(b."Count") FILTER (WHERE b."Kind"='Service' AND b."ItemKey"='24') AS lost_on_24_lodge,
  SUM(b."Count") FILTER (WHERE b."Kind"='Service' AND b."ItemKey" NOT IN ('1','3','4','7','24','11','12','26','27','28','29','30','31','32')) AS lost_on_other_services,
  SUM(b."Count") FILTER (WHERE b."Kind"<>'Service') AS lost_in_other_columns
FROM commissioner_monitoring.monitoring_offices o
LEFT JOIN commissioner_monitoring.monitoring_office_setups s ON s."OfficeId"=o."Id"
LEFT JOIN commissioner_monitoring.monitoring_opening_balances b ON b."OfficeSetupId"=s."Id"
GROUP BY 1,2,3 ORDER BY 1;
```

An affected Anchal cannot fix this in the portal, because the save is locked. Decide its correction with RMC; this plan does not change saved balances.

Release the backend first, then the frontend.

## Not in this plan

- An in-portal way to correct a saved opening balance.

## Appendix A: Hindi drafts for RMC's reader

| English | Hindi |
|---|---|
| Pending at start | आरंभ में लंबित |
| First reporting day | रिपोर्टिंग का पहला दिन |
| Entries cannot be filed for any day before this. | इससे पहले के किसी दिन की प्रविष्टि दर्ज नहीं की जा सकती। |
| You can save this only once. It cannot be changed afterwards. | इसे केवल एक बार सहेजा जा सकता है। बाद में बदला नहीं जा सकता। |
| Enter a number. Type 0 if nothing is pending. | संख्या लिखें। कुछ लंबित न हो तो 0 लिखें। |
| Use digits only, for example 25 | केवल अंक लिखें, जैसे 25 |
| 8 of 12 filled | 12 में से 8 भरे गए |
| 3 boxes need attention | 3 खानों को ठीक करना है |
| Review numbers | संख्याएँ जाँचें |
| Check before saving | सहेजने से पहले जाँच लें |
| All 12 services are 0. Save only if nothing is pending. | सभी 12 सेवाओं में 0 है। कुछ भी लंबित न हो तभी सहेजें। |
| Go back and edit | वापस जाकर बदलें |
| Save permanently | स्थायी रूप से सहेजें |
| Opening balances for this Anchal are already saved. | इस अंचल के प्रारंभिक शेष पहले ही सहेजे जा चुके हैं। |
| Continue to Today's Entry | आज की प्रविष्टि पर जाएँ |
| Your session has ended. Note your numbers, then sign in again. | आपका सत्र समाप्त हो गया है। संख्याएँ लिख लें, फिर दोबारा लॉगिन करें। |
| Sign in again | दोबारा लॉगिन करें |
| No connection. Your numbers are still here. Check the internet and press Save again. | इंटरनेट नहीं है। आपकी संख्याएँ सुरक्षित हैं। इंटरनेट जाँचकर फिर सहेजें। |
| The portal could not save just now. Your numbers are still here. Try again in a minute. | पोर्टल अभी सहेज नहीं सका। आपकी संख्याएँ सुरक्षित हैं। एक मिनट बाद फिर प्रयास करें। |
