/** The three companies the Hub starts with (used by the seed and create-superadmin scripts). */
export const companies = [
  {
    slug: "farms",
    name: "Xanthos Farms Limited",
    shortName: "Xanthos Farms",
    rc: "1997515",
    address: "Plot 527 Imiringi Industrial Layout, Yenagoa, Bayelsa State",
    websiteUrl: "https://www.xanthosfarms.com",
    colour: "#143F2A",
    logo: "/brand/farms-mark.svg",
  },
  {
    slug: "energy",
    name: "Xanthos Energy Limited",
    shortName: "Xanthos Energy",
    rc: "1513580",
    address: "No. 27 Ididie Hotel Road, Ekeki, Yenagoa, Bayelsa State",
    websiteUrl: "https://www.xanthosenergy.org",
    colour: "#F47216",
    logo: "/brand/energy-mark.svg",
  },
  {
    slug: "acilles",
    name: "Acilles International Limited",
    shortName: "Acilles International",
    rc: null, // RC numbers in the profile are inconsistent; confirm with CAC before filling in.
    address: "Yenagoa, Bayelsa State",
    websiteUrl: null, // Domain is acilles.org; set https://www.acilles.org once the site is live.
    colour: "#1D4E89",
    logo: null,
  },
];
