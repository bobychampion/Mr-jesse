/**
 * Temporary, hand-maintained items shown on Today until the related modules
 * exist. Each one should be deleted once real data replaces it.
 */
export const knownDeadlines = [
  {
    // Every certificate seen in the three company profiles expires on this date.
    // Remove when the Document vault (week 2) holds the real certificates.
    date: "2026-12-31",
    title: "Company certificates expire",
    detail: "Tax clearance, NSITF, ITF and BPP certificates (and PenCom, where it applies) for all three companies run out on 31 December 2026. Start the 2027 renewals now.",
  },
];

export const setupChecklist = [
  { title: "Pay the project deposit", detail: "Invoice XG-HUB-2026-001 (₦525,000)." },
  { title: "List who needs company email", detail: "For each company. Energy and Acilles move from Gmail to company email." },
  { title: "Put certificate scans in Google Drive", detail: "All three companies; then link each one in Certificates." },
  { title: "Create a Google Drive folder per company", detail: "Share it with the staff who need it, and link it in Company files." },
  { title: "Share the accountant’s contact", detail: "To confirm the tax and compliance calendar." },
  { title: "Choose an admin for each company", detail: "One person per company to manage staff and documents." },
];
