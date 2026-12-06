# Xanthos Farms Limited: Website Plan

Source: *Xanthos Farms 2026 Profile Completed.pdf* (174 pages). The public-facing profile is pages 109–120. The rest are annexes: CAC documents, 2023/2024 financial statements, tax/pension/NSITF/ITF/BPP certificates and staff CVs.

---

## 1. What the company is (summary)

| | |
|---|---|
| Name | Xanthos Farms Limited, RC 1997515, incorporated 10 Nov 2022 |
| Tagline | "Cultivating Prosperity for a Sustaining Tomorrow" |
| Name meaning | "Xanthos" is Greek for golden vitality |
| HQ | Plot 527 Imiringi Industrial Layout, Yenagoa, Bayelsa State |
| Operating areas | Nembe, Ogbia and Yenagoa LGAs, Bayelsa |
| Phone | +234 703 554 5186 |
| Core business | Oil palm farming and milling |
| Other lines | Plantain farming, fish farming (catfish, tilapia), general agricultural services, civil construction |

**Who the site is for:**
1. Buyers of palm oil, kernels, plantain and fish (refiners, soap makers, feed millers, traders, wholesalers)
2. Smallholder farmers (outgrower programme, toll milling, inputs, training)
3. Government and corporate clients (civil construction, BPP-registered contractor)
4. Investors and partners

**Leadership:**

| Role | Name | Email |
|---|---|---|
| Managing Director / CEO | Dr. Allen-Ameri Jessie Domokuma (PhD, MSc, 15+ yrs) | Jessie.ameri@xanthosfarms.com |
| Head of Agronomy (Oil Palm & Plantain) | Jerome Dieah Uriah (MSc, BSc, 15+ yrs) | none provided |
| Head of Aquaculture | Clark Samson Esotukuku (PG, BSc, 10+ yrs) | Clark.samson@xanthosfarms.com |
| Civil Works / Project Engineer | Engr. Chukwuma Dominic Nduka (COREN, MSc, 10+ yrs) | none provided |
| Finance & Administration | Matthew Nimiworimini Noah (ACA, BSc, 10+ yrs) | Nimi.noah@xanthosfarms.com |
| General | | Info@xanthosfarms.com |

---

## 2. Sitemap

```
Home
About Us            story, name meaning, vision/mission, values, leadership
Services            overview of 5 lines, each with its own page:
  ├─ Oil Palm Farming & Milling   (flagship page, the longest)
  ├─ Plantain Farming
  ├─ Fish Farming (Aquaculture)
  ├─ Agricultural Services        consultancy, training, inputs, contract farming
  └─ Civil Construction
Products            palm oil (CPO), palm kernel & by-products, plantain, fish: "Request a quote"
Partner With Us     outgrowers/smallholders, toll milling, investors, contractors
Sustainability
Compliance          statutory registrations (summary only, see section 6)
Contact             form + map + direct emails
(Later) News / Gallery, once real farm photos exist
```

### Home page, top to bottom
1. **Hero:** full-width plantation photo, tagline, two buttons ("Our Services" / "Request a Quote")
2. **Trust strip:** RC 1997515 · BPP Registered · Tax, PenCom, NSITF and ITF compliant · Bayelsa-based
3. **Five services:** cards with photo and short summary
4. **Nursery-to-mill value chain:** a horizontal timeline (Nursery → Plantation → Harvest → Mill → CPO/Kernel → Market)
5. **Why choose Xanthos:** the six strengths from the profile
6. **Sustainability teaser**
7. **Partner call-to-action:** farmers, buyers, investors
8. **Footer:** contacts, operating areas, quick links

### Contact form routing (enquiry dropdown)

| Enquiry type | Goes to |
|---|---|
| General | Info@ |
| Partnership / investment | Jessie.ameri@ (cc Info@) |
| Fish / fingerlings / aquaculture | Clark.samson@ |
| Quotes, invoices, procurement, accounts | Nimi.noah@ |
| Palm oil, plantain, construction | Info@ (to be confirmed) |

---

## 3. Visual direction

The PDF already uses **deep forest green with gold accents**. The site should keep that so the brand stays consistent.

### Colours

| Token | Hex | Use |
|---|---|---|
| Forest (primary) | `#143F2A` | header, footer, hero overlays, primary buttons |
| Leaf | `#2E6B3F` | hover states, icons, links |
| Gold ("Xanthos") | `#C9A227` | thin rules, highlights, small accents only |
| Palm-fruit orange | `#C2531B` | sparing call-to-action accent (red-orange of ripe palm fruit) |
| Cream | `#FAF7EF` | page background |
| Sage | `#E7EEE5` | alternate section background |
| Ink | `#1C2620` | body text |

### Typography (Google Fonts, free)
- **Headings:** *Fraunces*, a warm serif that feels established and earthy
- **Body/UI:** *Inter* or *Source Sans 3*, clean and very readable on phones
- Small caps and letter-spaced labels (e.g. "C O M P A N Y   P R O F I L E") echo the PDF cover

### Style
- Premium-agri feel: large edge-to-edge photography, generous whitespace
- Thin gold rules as dividers, borrowed from the PDF cover
- Subtle palm-frond line pattern on dark green sections
- Rounded cards with soft shadows; light scroll fade-ins (respecting reduced-motion)
- Mobile-first, since most Nigerian visitors browse on phones. Keep pages light: compressed WebP images and lazy loading.
- A WhatsApp click-to-chat button for +234 703 554 5186

### Logo
A logo exists. It is on the company letterhead (PDF page 36) and extracted to `assets/from-pdf/brand/`:
- **Design:** a green leaf sprout and gold sun over green fields, inside a gold/green ring
- **Wordmark:** "XANTHOS" in green and "FARMS LIMITED" in gold
- **Strapline:** "Sustainable Farming | Healthy Food | Brighter Tomorrow"

The extract is low-resolution (about 645px wide, with JPEG artifacts), so the logo has been **redrawn as SVG** in `assets/brand/`:

| File | Use |
|---|---|
| `xanthos-logo.svg` | full logo with strapline |
| `xanthos-logo-compact.svg` | without strapline, for the site header |
| `-reverse` versions | for dark green backgrounds |
| `xanthos-mark.svg` | the symbol alone |
| `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`, `icon-512.png` | browser and phone icons |
| PNG exports | for documents and social media |

The lettering is Poppins (a free, open-licence font), converted to shapes. Regenerate everything with `python scripts/build_logo.py`. If the client's original artwork turns up, swap it in.

The letterhead's big soft leaf shapes and gold-over-green wave footer are good motifs to reuse on the site. Its colors confirm the palette: green `#1F7A2E` to `#0F5132`, gold `#D4A23A`.

---

## 4. Images (free, commercial-use)

**Sources:** Unsplash, Pexels and Pixabay. All three allow free commercial use with no attribution required; credits will still go in a `CREDITS.md` file. Images will be downloaded, resized and saved as WebP (hero ~1920px, cards ~800px).

| Section | Search terms |
|---|---|
| Home hero | "oil palm plantation aerial", "palm plantation Africa" |
| Oil palm | "oil palm fruit bunch", "palm fruits", "palm oil mill", "red palm oil" |
| Plantain | "plantain farm", "plantain bunch", "banana plantation" |
| Fish farming | "catfish pond", "tilapia fish farm", "fish harvest net", "aquaculture tanks" |
| Agric services | "African farmer training", "seedlings nursery", "farmer field" |
| Civil construction | "road construction Africa", "culvert construction", "construction site excavator" |
| Sustainability | "compost mulch", "river Niger Delta", "green field sunrise" |
| About / people | "Nigerian farmers", "African agriculture team" |

**Image rules:**
- Prefer West African settings and people so the site feels local
- Avoid images showing other companies' branding

**Note on the PDF's own photos:** the illustrations in the profile (e.g. the mill with "Xanthos Farms Ltd" signage) appear to be AI-generated. Do not use them as if they were real facilities. Replace stock images with real farm and mill photos as soon as the client can supply them; that does the most for credibility.

---

## 5. Tech stack (recommended)
- **Astro + Tailwind CSS**: a static site, very fast, good SEO, cheap or free to host
- **Contact form:** Web3Forms or Formspree (free tier) if static hosting; a PHP mailer if the host is cPanel on the xanthosfarms.com domain
- **Hosting:** Netlify / Vercel / Cloudflare Pages (free), or the existing cPanel host behind the domain
- **SEO:**
  - Meta tags and Open Graph images
  - `LocalBusiness` schema (Yenagoa address and phone)
  - sitemap.xml
  - Google Business Profile
- **Analytics:** Google Analytics or Plausible

---

## 6. Content cautions (keep off the public site)
- **Financial statements, staff CVs, home addresses and personal phone numbers.** These are private.
- **Certificate reference numbers and tax ID.** On the Compliance page, show the certificate name, issuing body and "valid through Dec 2026". Offer the full documents "on request" for procurement, rather than posting the scans.
- **Gmail address.** The PDF uses xanthosfarms@gmail.com. The site should use **Info@xanthosfarms.com** (more professional).
- **Inconsistency to check with the client:** the 2023 financial statements mention incorporation on "29 Oct 2018", while the CAC certificate says 10 Nov 2022. The site will use **10 Nov 2022**.
- **Facts to confirm:**
  - Hectares under cultivation, mill capacity (tonnes/day) and pond count
  - Which services are operating now and which are planned (e.g. the PDF says the company is "building" the integrated value chain)
  - These numbers would make strong homepage stats. No figures will be invented.

---

## 7. Build phases
1. **Setup:** Astro + Tailwind project, design tokens, fonts, layout, header/footer
2. **Images:** source, optimise and credit stock photos
3. **Pages:** Home → Services (×5) → About → Products → Partner → Sustainability → Compliance → Contact
4. **Contact form** with email routing; WhatsApp button
5. **SEO and performance:** metadata, schema, sitemap, Lighthouse pass, mobile check
6. **Review with client:** swap in real photos and logo, confirm facts, then deploy to xanthosfarms.com
