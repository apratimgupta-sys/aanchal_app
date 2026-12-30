# Data Correction reported by service — design

Status: built.

Frontend repo `CommissionerDashboard` (branch `ui-rebuild`) and backend repo `backend-anchal` (branch `role-manager`).

## 1. Intent

"Data Correction Application Reporting" (service 7) is today one line per Anchal per day: applications received, disposed, and the amount collected, with one pending balance. It cannot say which service the correction was for.

The office wants the clerk to pick the service from a dropdown on the Data Correction form, and to submit the day's figures for that service. A correction for a holding and a correction for a water connection are different work, with different volumes and different pending cases, and the Commissioner should be able to see them apart.

## 2. The audit: which services can have a citizen data-correction application

Scope is the services the daily entry offers today, which are ten: 1, 2, 3, 4, 5, 6, 7, 11, 12 and 24. The eight field-work services (reported as visits) and the seven withdrawn services (18 to 23 hidden, 25 removed) are outside it.

| Service | Verdict | Why |
|---|---|---|
| 1 New Holding Application (SAF) | **Included** | The property record: name, area, usage, ownership. |
| 3 Municipal Trade Licence | **Included** | Name, trade and address on the licence. |
| 4 New Water Connection | **Included** | Name, address, connection category. |
| 11 Birth and Death Registration | **Included** | Name and date corrections are among the most common. |
| 24 Lodge/Hostel/Banquet Hall licence | Excluded for now | A licence record like trade licence, but corrections are rare. Adding it later is one entry in the master. |
| 2 Holding Tax Payment, 5 Water User Charge, 6 Waste User Charge | Excluded | A wrong posting gets an adjustment, not a citizen application. |
| 7 Data Correction | Excluded | It cannot be a correction of itself. It becomes the heading. |
| 12 Public Grievance | Excluded | A grievance about a wrong record is filed as a grievance. |

This is a reading of the service list and of the Ranchi Municipal Corporation citizen charter, which lists no correction service at all. The office has confirmed the four included services.

## 3. Goals, non-goals, anti-goals

Goals
- The clerk opens Data Correction, picks one of four services, enters received, disposed and amount for it, and submits. One submission per service per day.
- Each of the four keeps its own pending balance, starting from zero.
- The Commissioner's dashboard shows the four apart wherever it lists services.
- A service the clerk does not fill in is "not filed", not zero. A zero is recorded by entering 0 in the required figures and submitting.

Non-goals
- No sub-types for any other service.
- No per-service permissions, and no change to who may report.
- No carrying of the old Data Correction history onto the four services: it cannot be split. It is left where it is and drops out of every figure (section 6.5).
- No change to how other services are entered, balanced or shown.

Anti-goals (would make this a failure even if it works)
- A dropdown that only labels the entry while the figures and the pending balance stay shared.
- A skipped service silently stored as zero.
- A second place that lists service ids by hand in the frontend source.
- A pending balance that moves by anything other than that service's own received minus disposed.

## 4. Constraints that bind the build

- Everything downstream is keyed by service id: opening balance, pending balance, the daily entry, the audit snapshots, the dashboard rows. The design keeps it that way.
- The frontend derives the offered services from the service master and the form shape; no source file under `src/` may spell service ids out (`tests/domain/derive-dont-list.test.ts` reads the source for it). Data files are not scanned.
- The backend has no service master, so the shapes, the withdrawn sets and the names are copied by hand and held against the shared golden file `shape-twin.fixture.json`, which is committed identically in both repos. Any change here is made in both, in the same change.
- Blank is not zero is not "—": unrecorded, recorded zero, a ratio with nothing received.
- Every visible string is English and Hindi. Server messages shown to the user are translated by exact match in `src/client/i18n.tsx`, and the hand-kept list in `tests/ui/password-reset-midsession.test.tsx` carries them.
- Money is stored in paise.
- No document, comment or string may mention how the software was written.

## 5. Approaches considered

1. **Four new service lines behind one form card (chosen).** Service 7 stays in the master as a heading that is not reported itself. Four new services, 26 to 29, each with the same shape as service 7 (a queue and money together), are the lines a clerk reports on. The entry form shows one "Data Correction" card with a dropdown over the four. Opening balances, pending, entries, audit and the dashboard all work per service id already, so they carry over with small changes.
   Cost: the new ids touch the service master, the hand-kept backend sets, the golden file, and the office setup, and every office that already has its opening balances needs the new lines to read as zero.
2. **A "sub-service" field on every entry.** The cleanest idea on paper, but it touches every query, balance, audit snapshot and dashboard figure, and it is worth it only if other services will need sub-types. Rejected as too wide for this need.
3. **A label on the existing entry with shared figures.** Quick, but the numbers cannot be split by service and the pending figure would mean nothing. Rejected.

## 6. The design

### 6.1 Service master (both repos)

- `src/shared/services.json` gains four entries, ids 26 to 29, appended after 25, each with unit `Cases / ₹` (which derives the queue-and-money shape), category `Property`, and a new field `"parent": 7`. Service 7 keeps its entry and is the heading.
- Names (English / Hindi). The Hindi is proposed and needs the office's reading before release:
  - 26: Holding Application (SAF) / होल्डिंग आवेदन (SAF)
  - 27: Municipal Trade Licence Application / नगर निगम व्यापार लाइसेंस आवेदन
  - 28: Water Connection Application / जल संयोजन आवेदन
  - 29: Birth and Death Registration / जन्म एवं मृत्यु निबंधन
- Derived from the data, never listed in code: a service is a **heading** when another service names it as `parent`. A heading is not collected by the daily entry. `dailyEntryCollects(id)` becomes: not field work, not withdrawn, not a heading. The children are collected.
- Backend `MonitoringRules`: `ServiceCount` 25 to 29; `CounterRevenueServices` gains 26 to 29; a new `GroupHeadings = {7}` set, excluded in `DailyEntryCollects`; `DailyEntryServiceCount` becomes 13 by itself. The provisioner's `ServiceNames` array gains the four names, in id order. The golden file gains the four shapes, four names, and a `groupHeadings` entry, in both repos. A test on each side asserts the two agree.
- Service 7 stays valid everywhere (old rows remain readable until they are deleted), but filing against it is refused with the same kind of 422 the daily entry already gives for a service it does not collect.

### 6.2 The entry form

- The service list on the left shows one "Data Correction" item, at its present place (04), not five. It shows a tick when at least one of the four has been filed for the day.
- Opening it shows the usual form for the picked service with a dropdown above the figures, labelled "Correction for which service" / "किस सेवा के लिए सुधार". Its four options carry a tick when that service already has an entry for the day. The first option is selected when the card opens.
- Changing the dropdown goes through the same unsaved-draft guard as switching services in the list does, so a half-typed entry is never silently lost.
- The form below the dropdown is the existing one: received, disposed, amount, the same labels ("Applications received" and "Applications disposed", which service 7 has today, carried to the four by their parent), the same validation, the same one-submission-per-service-per-day correction flow.
- Hindi and English headings name the picked service, for example "Water Connection Application".

### 6.3 Opening balances and the setup screen

- Offices already set up have opening-balance rows for ids 1 to 25 only. The backend builds the setup it hands to every reader with a zero opening for any id that has no row, so the four new lines read as zero everywhere without touching the stored rows. That one place (`ToDto`) feeds the entry, the day view, the ledger and the dashboard.
- Saving the initial balances requires one balance per service in the master; the count becomes 29. The two sentences that say "all 25 services" (the server's 422 message and its Hindi, and the setup page's help text) are made to follow the count.
- The initial-balances screen lists the four new lines, at zero.
- Three frontend places spell the count of services as 25 and are made to follow the size of the service master instead: the setup form's schema (`src/client/pages/InitialBalances.tsx`, `length(25)`), the entry-range check in `src/domain/ledger.ts` (`serviceId > 25`), and the two sentences above. `SERVICE_MAX` in `src/domain/visit.ts` bounds field visits, which only ever use field-work services, and is left alone.

### 6.4 The dashboard

- It already lists services from the helpers that derive the daily services, so the four appear in the Service-wise progress table, in the Collection chart's service filter (they collect an amount), and in the Received and disposed chart's service filter (they move a pending balance). Service 7, no longer collected, drops out of all three.
- Numbering: the entry list numbers its items 01 to 10 as today, with Data Correction at 04. The dashboard numbers the four as 04.1 to 04.4 under it, so the Commissioner and the clerk still mean the same thing by "service 04".
- The expected-reports count per day goes from 10 to 13. No screen shows it now.

### 6.5 Old data

- Entries already filed for service 7 cannot be placed on any of the four. They are **not deleted**: the database deliberately refuses to delete or change audit and correction records (the code and a database rule both enforce it), and every entry is stored through them. Deleting would mean switching that protection off.
- They do not need to be deleted. Every total, pending balance and chart counts only the services the daily entry collects, and once service 7 is a heading it is not one of them. The old entries therefore add nothing to any figure, and the four lines start from zero.
- Two consequences, both accepted: an old service 7 entry can no longer be corrected (it is refused like any entry for a service the daily entry does not collect), and a figure pinned explicitly to service 7 through the API would still show the old numbers. No screen offers that.
- The opening balance row for service 7 stays. The dashboard's service lists and totals do not read it, but an unpinned dashboard call still adds service 7's closing complaints and field balances, and the entries list endpoint (`/dashboard/entries`) unpinned still lists the old service-7 entries. No screen shows either.

## 7. Order of release

1. Backend first. 2. Frontend next, soon after, so no clerk is left on a form that still offers service 7 (a filing against it is refused once the backend is live). An office not yet set up cannot save its setup until both sides are live, whichever goes first: an old frontend sends 25 balances, which the new backend refuses (the message names 29 services), and a new frontend sends 29, which an old backend refuses. Backend first keeps that window short. The service list endpoint reads a catalog table that the provisioner fills; nothing in the frontend reads it and entries do not depend on it, but re-running the provisioner adds the four names there.

## 8. Risks and what must be tested

- A pending balance leaking between the four: each line's closing balance moves only by its own received minus disposed (test with two lines in one day).
- An office set up before this change reads zero openings for 26 to 29 and can file against them without re-doing setup.
- Filing against 7 is refused; filing against 26 to 29 is accepted; filing against 24 and the field-work services behaves as before.
- The golden file agrees in both repos.
- Skipped service stays "not filed": no entry row is created, the Anchal totals do not change, and the pending balance carries unchanged.
- The dashboard's three service lists show the four and not 7, with the right numbers (04.1 to 04.4) in English and Hindi.
- The Anchal table's totals, the Service table's total, the Collection total and the trend sums still agree for one period and one Anchal, now over 13 lines.
- A draft in the dropdown is guarded the same way as a draft in the list.

## 9. Left to the builder

- Exact markup and spacing of the dropdown, within the existing form styling.
- The wording of the 422 message for service 7 and its Hindi, in the form of the existing ones.
- Test fixtures and helper names.

## 10. Amended 3 December 2026: no amount collected

The four parts take no money. They are counter services: received and disposed, the pending balance moving as
before, unit `Cases`, and no amount field. Where sections 1 to 9 above say the parts keep the queue-and-money
shape or collect an amount, this section wins. Service 7 keeps that shape so its old entries stay readable. The
Collection chart's service filter no longer lists the parts.
