// Where a service sits in the daily entry's list, which is the number a clerk
// reads (01 to 10). The list is grouped (counter work, then collections), so the
// position is not the service id: the id is what is stored and sent, the
// position is only what is shown. Written out by hand on purpose. Deriving it
// from the app's own ordering would make the tests agree with whatever the app
// does, and this table is what says what the app should do.
//
// The eight field-work services (8, 9, 10, 13, 14, 15, 16, 17) are reported by
// field officers as visits, and the seven withdrawn ones (18-23, 25) are off the
// entry by decision. None is on the daily entry, so none has a position: asking
// for one is an error, not "undefined".
const POSITION: Record<number, number> = {
  1: 1, 3: 2, 4: 3, 7: 4, 11: 5, 12: 6, 24: 7,
  2: 8, 5: 9, 6: 10,
};

// A part's place under its heading.
const PART_POSITION: Record<number, string> = {
  26: "04.1", 27: "04.2", 28: "04.3", 29: "04.4",
  30: "07.1", 31: "07.2", 32: "07.3",
};

export const servicePosition = (serviceId: number): string => {
  const part = PART_POSITION[serviceId];
  if (part !== undefined) return part;
  const position = POSITION[serviceId];
  if (position === undefined) throw new Error(`service ${serviceId} is not on the daily entry`);
  return String(position).padStart(2, "0");
};

// The list as the clerk reads it, top to bottom, by service id. Hand-written, in
// the same order as the table above.
export const OFFERED_IDS: readonly number[] = [1, 3, 4, 7, 11, 12, 24, 2, 5, 6];
// The eight that are reported as visits instead.
export const FIELD_WORK_IDS: readonly number[] = [8, 9, 10, 13, 14, 15, 16, 17];
// Hidden from the daily entry (18-23) or removed from it (25), by the client's decision.
export const WITHDRAWN_IDS: readonly number[] = [18, 19, 20, 21, 22, 23, 25];
// The four parts of data correction, as numbered under their heading and listed on the dashboard.
export const PART_IDS: readonly number[] = [26, 27, 28, 29];
// The three parts of the lodge, hostel and banquet hall licence, numbered under 07.
export const LICENCE_PART_IDS: readonly number[] = [30, 31, 32];
// The dashboard's list, top to bottom: the clerk's list with each heading replaced by its parts.
export const DASHBOARD_IDS: readonly number[] = [1, 3, 4, 26, 27, 28, 29, 11, 12, 30, 31, 32, 2, 5, 6];
// What the dropdown over a heading's parts is labelled, by heading. Written out by hand like the rest of this table.
export const PART_LABEL: Record<number, { en: string; hi: string }> = {
  7: { en: "Correction for which service", hi: "किस सेवा के लिए सुधार" },
  24: { en: "Licence for", hi: "किसके लिए लाइसेंस" },
};
// The heading each part is reached through.
export const PART_HEADING: Record<number, number> = { 26: 7, 27: 7, 28: 7, 29: 7, 30: 24, 31: 24, 32: 24 };

// How the dashboard names a service. A part carries its group's name in front, written out here by hand (not
// derived from the service master) so the group wording is pinned independently of the code that builds it.
const GROUP_NAME: Record<number, { en: string; hi: string }> = {
  26: { en: "Data Correction Application", hi: "डेटा सुधार आवेदन" },
  27: { en: "Data Correction Application", hi: "डेटा सुधार आवेदन" },
  28: { en: "Data Correction Application", hi: "डेटा सुधार आवेदन" },
  29: { en: "Data Correction Application", hi: "डेटा सुधार आवेदन" },
  30: { en: "Lodge/Hostel/Banquet Hall Licence", hi: "लॉज/हॉस्टल/बैंक्वेट हॉल लाइसेंस" },
  31: { en: "Lodge/Hostel/Banquet Hall Licence", hi: "लॉज/हॉस्टल/बैंक्वेट हॉल लाइसेंस" },
  32: { en: "Lodge/Hostel/Banquet Hall Licence", hi: "लॉज/हॉस्टल/बैंक्वेट हॉल लाइसेंस" },
};
export const dashboardNameOf = (id: number, lang: "en" | "hi", plain: string): string =>
  GROUP_NAME[id] ? `${GROUP_NAME[id][lang]}: ${plain}` : plain;
