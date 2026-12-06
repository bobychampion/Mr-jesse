import type { ImageMetadata } from 'astro';

import bungalow from '../assets/images/building-bungalow.jpg';
import pavedCourt from '../assets/images/building-paved-court.jpg';
import hallEntrance from '../assets/images/hall-entrance.jpg';
import blocksSite from '../assets/images/classroom-blocks-site.jpg';
import redRoof from '../assets/images/classroom-block-red-roof.jpg';
import blueRoof from '../assets/images/school-blocks-blue-roof.jpg';
import arcade from '../assets/images/building-arcade.jpg';
import hallInterior from '../assets/images/hall-interior.jpg';
import blockSide from '../assets/images/classroom-block-side.jpg';
import blockFront from '../assets/images/classroom-block-front.jpg';
import classroomInterior from '../assets/images/classroom-interior.jpg';
import sanitation from '../assets/images/sanitation-block.jpg';

import fuelTankers from '../assets/images/stock/fuel-tankers.jpg';
import fuelTruck from '../assets/images/stock/fuel-tanker-truck.jpg';
import rigSupply from '../assets/images/stock/rig-supply-vessel.jpg';
import speedboat from '../assets/images/stock/speedboat.jpg';
import tugboat from '../assets/images/stock/tugboat.jpg';
import oilSlick from '../assets/images/stock/oil-slick.jpg';
import mangroves from '../assets/images/stock/mangroves.jpg';
import mangroveRoots from '../assets/images/stock/mangrove-roots.jpg';
import refineryTanks from '../assets/images/stock/refinery-tanks.jpg';
import industrialWorker from '../assets/images/stock/industrial-worker.jpg';
import waterTreatment from '../assets/images/stock/water-treatment.jpg';
import treatmentAerial from '../assets/images/stock/treatment-plant-aerial.jpg';
import clarifiers from '../assets/images/stock/clarifier-tanks.jpg';
import offshorePlatform from '../assets/images/stock/offshore-platform.jpg';
import craneVessel from '../assets/images/stock/crane-vessel.jpg';

import editable from './editable.json';

/**
 * Contact details, taglines, the notice banner and news come from
 * editable.json, which the Group Hub edits (Websites > Edit website).
 */
export const site = editable;
const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

export const company = {
  name: 'Xanthos Energy Limited',
  shortName: 'Xanthos Energy',
  tagline: editable.tagline,
  strapline: editable.strapline,
  promise: ['Quality', 'Safety', 'Excellence'],
  rc: '1513580',
  incorporated: '26 July 2018',
  address: editable.contact.address,
  addressShort: editable.contact.addressShort,
  phones: editable.contact.phones.map((p) => ({ label: p, href: telHref(p) })),
  whatsapp: `https://wa.me/${editable.contact.whatsapp}`,
  email: editable.contact.email,
  /** Staff email login (cPanel webmail on Namecheap). Use the bare login address, never a link containing a cpsess session token. */
  webmail: 'https://server265.web-hosting.com:2096/',
  mapQuery: editable.contact.mapQuery,
  sister: { name: 'Xanthos Farms Limited', url: 'https://www.xanthosfarms.com' },
};

/** Who handles which kind of enquiry (used by the contact form). All go to the main inbox for now. */
export const contacts = [
  { key: 'general', label: 'General enquiry', team: 'General enquiries', email: company.email },
  { key: 'quote', label: 'Request a quote for a service', team: 'Operations & technical team', email: company.email },
  { key: 'products', label: 'Petroleum products supply', team: 'Product sales', email: company.email },
  { key: 'partnership', label: 'Partnership, tender or procurement', team: 'Office of the Executive Director', email: company.email },
] as const;

export const nav = [
  { label: 'About', href: '/about/' },
  { label: 'Services', href: '/services/' },
  { label: 'Projects', href: '/projects/' },
  { label: 'Quality & HSE', href: '/hse/' },
  ...(editable.news.length ? [{ label: 'News', href: '/news/' }] : []),
];

export const leadership = [
  { name: 'Mrs. Ebi Akweley Ameri', role: 'Managing Director / CEO' },
  { name: 'Mr. Jessie D. Allen-Ameri', role: 'Executive Director' },
  { name: 'Mr. Kinika Anthony', role: 'Technical Director' },
];

export const compliance = [
  { doc: 'Certificate of Incorporation', body: 'Corporate Affairs Commission (CAC)', status: `RC ${company.rc} · Incorporated ${company.incorporated}` },
  { doc: 'Tax Clearance Certificate', body: 'Nigeria Revenue Service (Yenagoa ETO)', status: 'Valid to 31 Dec 2026' },
  { doc: 'ECS Clearance Certificate', body: 'Nigeria Social Insurance Trust Fund (NSITF)', status: 'Valid to 31 Dec 2026' },
  { doc: 'Certificate of Compliance', body: 'Industrial Training Fund (ITF)', status: 'Valid to 31 Dec 2026' },
  { doc: 'Interim Registration Report', body: 'Bureau of Public Procurement (BPP)', status: 'Valid to 31 Dec 2026' },
];

export const equipment = [
  { name: 'Crawler excavator', detail: 'XCMG, 12 m maximum digging height' },
  { name: 'Wheel loader', detail: 'ZL50, 2.7–4.5 m³ bucket' },
  { name: 'Bulldozer', detail: 'Caterpillar' },
  { name: 'Truck crane', detail: '50 t lifting capacity, 57 m lifting height' },
  { name: 'Dump truck', detail: 'Komatsu HD785' },
  { name: 'Motor grader', detail: 'Caterpillar 140K' },
  { name: 'Backhoe loader', detail: 'GR135, 4×4' },
  { name: 'Road roller', detail: 'XS143J single drum, 14 t' },
  { name: 'Telescopic boom lift', detail: '22 m working height' },
  { name: 'Low-bed trucks and certified skips', detail: 'For safe waste and equipment haulage' },
];

export const gallery: { src: ImageMetadata; alt: string; caption: string }[] = [
  { src: blockFront, alt: 'A completed single-storey classroom block with a red roof and green dado', caption: 'Classroom block, completed' },
  { src: blueRoof, alt: 'A cluster of school buildings with blue roofs around a courtyard', caption: 'School buildings and courtyard' },
  { src: hallEntrance, alt: 'The entrance of a large hall with a pitched roof and brick piers', caption: 'Multi-purpose hall, entrance' },
  { src: hallInterior, alt: 'The finished interior of a large hall with ceiling lights', caption: 'Multi-purpose hall, interior' },
  { src: arcade, alt: 'A long building with an arched arcade and interlocking paving', caption: 'Arcaded block and paving' },
  { src: bungalow, alt: 'A finished bungalow-style building with a hipped roof', caption: 'Office and residential building' },
  { src: redRoof, alt: 'A long classroom block with a red roof under trees', caption: 'Classroom block' },
  { src: blocksSite, alt: 'Two completed classroom blocks on an open site', caption: 'Classroom blocks on site' },
  { src: blockSide, alt: 'Side view of a completed classroom block', caption: 'Classroom block, side view' },
  { src: classroomInterior, alt: 'A finished classroom with a blackboard and ceiling', caption: 'Classroom interior' },
  { src: pavedCourt, alt: 'Interlocking paving with a red border in front of a building', caption: 'Paving and external works' },
  { src: sanitation, alt: 'A small finished sanitation block', caption: 'Sanitation block' },
];

export interface ServiceSection {
  title: string;
  intro?: string;
  items: { name: string; text: string }[];
  steps?: boolean;
}

export interface Service {
  slug: string;
  title: string;
  short: string;
  badge?: string;
  icon: string;
  intro: string[];
  image: ImageMetadata;
  imageAlt: string;
  gallery?: { src: ImageMetadata; alt: string }[];
  highlights: string[];
  sections: ServiceSection[];
  specs?: { name: string; rows: [string, string][] }[];
  note?: { title: string; text: string };
  clients?: string;
  enquiry: (typeof contacts)[number]['key'];
}

export const services: Service[] = [
  {
    slug: 'petroleum-products',
    title: 'Petroleum Product Marketing',
    short: 'Supply of refined petroleum products to companies and communities, including hard-to-reach riverine locations.',
    icon: 'M9 3h6l1 3H8l1-3Zm-2 3h10v14a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V6Zm5 4c-1.5 2-2.5 3.3-2.5 4.5a2.5 2.5 0 0 0 5 0c0-1.2-1-2.5-2.5-4.5Z',
    image: fuelTankers,
    imageAlt: 'Tanker trucks lined up at an industrial yard under a blue sky',
    gallery: [{ src: fuelTruck, alt: 'A polished stainless-steel fuel tanker truck' }],
    intro: [
      'Within a short period, Xanthos Energy has established itself as a dependable supplier of refined petroleum products, including to clients in some of the most difficult terrain to reach in the Niger Delta.',
      'We recognise the gap between demand and supply of energy products in rural and low-income areas far from urban fuel depots. A significant share of product supply in such areas of the region is handled by us, and our ambition is to extend that reach across Africa.',
    ],
    highlights: ['Bulk and site deliveries', 'Riverine and rural reach', 'Reliable, scheduled supply'],
    sections: [
      {
        title: 'What we offer',
        items: [
          { name: 'Bulk supply to companies', text: 'Scheduled supply of refined products to operators, contractors, project sites and facilities.' },
          { name: 'Hard-to-reach locations', text: 'Delivery by road and water to riverine, swamp and remote locations, supported by our marine logistics capability.' },
          { name: 'Rural and underserved communities', text: 'Closing the supply gap for communities with poor access to urban energy centres.' },
        ],
      },
    ],
    clients: 'Oil and gas operators, contractors, project sites, marine operators, businesses and communities.',
    enquiry: 'products',
  },
  {
    slug: 'marine-logistics',
    title: 'Marine Logistics',
    short: 'Boats, barges and vessels that keep petroleum operations moving across creeks, rivers and coastal waters.',
    icon: 'M3 17c2 1.5 4 1.5 6 0s4-1.5 6 0 4 1.5 6 0M5 14l1-5h12l1 5M9 9V5h4l2 4',
    image: rigSupply,
    imageAlt: 'A supply vessel servicing an offshore rig at sunset',
    gallery: [
      { src: speedboat, alt: 'A speed boat crossing clear water' },
      { src: tugboat, alt: 'A red and black tugboat under way' },
    ],
    intro: [
      'To keep the operations of petroleum companies running smoothly, we have built up a fleet of marine equipment and facilities for work across the Niger Delta’s creeks, rivers and coastal waters.',
      'Our equipment is built with modern technology and operated by committed crews with the drive to deliver safe, efficient and dependable service.',
    ],
    highlights: ['Speed boats and house boats', 'Barges and tugboats', 'Vessels and security escort boats'],
    sections: [
      {
        title: 'Fleet and facilities',
        items: [
          { name: 'Speed boats', text: 'Fast transfer of crews, personnel and light supplies to field locations.' },
          { name: 'Barges and tugboats', text: 'Movement of equipment, materials, products and waste by water.' },
          { name: 'House boats', text: 'Floating accommodation and site offices for remote field operations.' },
          { name: 'Vessels and sea liners', text: 'Larger vessels for heavier and longer-distance marine logistics.' },
          { name: 'Security escort boats', text: 'Gun boats to support safe passage for crews and assets.' },
        ],
      },
    ],
    clients: 'Upstream operators, oilfield service companies, construction and remediation contractors.',
    enquiry: 'quote',
  },
  {
    slug: 'oil-spill-remediation',
    title: 'Oil Spill Clean-up & Remediation',
    short: 'Removal of hydrocarbons from land, swamps, creeks and shorelines, with mangrove restoration to bring sites back to life.',
    badge: 'Environmental',
    icon: 'M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11Zm-3 12a3 3 0 0 0 3 3',
    image: oilSlick,
    imageAlt: 'An oil slick spreading over rocky ground',
    gallery: [
      { src: mangroves, alt: 'A healthy stand of mangroves along the water' },
      { src: mangroveRoots, alt: 'The arching roots of mangrove trees' },
    ],
    intro: [
      'Our experienced specialists remove and remediate hydrocarbons from contaminated sites — on land, in swamps and creeks, along shorelines and offshore — including contamination at depths beyond one metre.',
      'We use Oil Spill Eater II (OSE II), a first-response bioremediation agent that is non-toxic and effective on all types of oil and environments. OSE II breaks down the molecular structure of hydrocarbons through bio-surfactants and enzymes.',
    ],
    highlights: ['Land, swamp and creek sites', 'Non-toxic OSE II bioremediation', '50,000+ juvenile mangroves in our nursery'],
    sections: [
      {
        title: 'Land and soil remediation',
        steps: true,
        items: [
          { name: 'Site preparation', text: 'Assessment, access and setting out of the impacted area.' },
          { name: 'Tilling and excavation', text: 'Tilling of impacted soil and excavation of hot spots.' },
          { name: 'Bulking and land farming', text: 'Bulking of impacted soil and land farming of the bulked soil.' },
          { name: 'Windrows and treatment', text: 'Building and breaking down windrows, homogenising the soil and applying OSE II to remove the contaminant.' },
        ],
      },
      {
        title: 'Swamp and creek remediation',
        steps: true,
        items: [
          { name: 'Assessment and preparation', text: 'Site assessment and clearing of impacted vegetation.' },
          { name: 'Treatment', text: 'Mopping stained vegetation with absorbent pads soaked in OSE II, and applying OSE II to impacted areas and contaminated water.' },
          { name: 'Debris recovery', text: 'Raking and bagging of oily debris for proper treatment and disposal.' },
          { name: 'Finishing', text: 'Trimming and cleaning of stained vegetation, including shoreline and mangrove cleaning.' },
        ],
      },
      {
        title: 'Mangrove restoration',
        intro: 'When oil coats mangrove roots it starves them of oxygen, and the trees die. We work with specialist partners to restore mangrove forests and other wetlands.',
        items: [
          { name: 'Mangrove nursery', text: 'Over 50,000 juvenile mangroves are being nursed and are ready for transplanting at client request.' },
          { name: 'Planting', text: 'Once disturbances are identified and removed, juveniles are moved by boat from the nursery and planted on the project site.' },
        ],
      },
    ],
    note: {
      title: 'Waste from clean-up',
      text: 'Every spill produces its own waste — oily soil and sludge, used absorbents, dead vegetation and debris. We sort and characterise it on site so each stream gets the right treatment and approved final disposal.',
    },
    clients: 'Oil and gas operators, government agencies and host communities.',
    enquiry: 'quote',
  },
  {
    slug: 'waste-management',
    title: 'Oilfield Waste Management',
    short: 'Cradle-to-grave handling and treatment of oil industry waste, including thermal desorption, incineration and tank cleaning.',
    badge: 'Waste to value',
    icon: 'M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13M10 11v6m4-6v6',
    image: refineryTanks,
    imageAlt: 'Storage tanks and process columns at an oil facility',
    gallery: [{ src: industrialWorker, alt: 'A worker in protective coveralls climbing a ladder at an industrial plant' }],
    intro: [
      'Oil and gas activities generate significant waste, and managing it — from removal and transport to treatment and final disposal — is one of the industry’s biggest challenges.',
      'Xanthos Energy manages oil industry waste from cradle to grave, in line with international best practice and local and international environmental regulations. Our treatment facility has temporary storage areas and applies several treatment methods, recovering oil where possible.',
    ],
    highlights: ['Collection to final disposal', 'Thermal desorption recovers oil', 'Tracked and documented'],
    sections: [
      {
        title: 'Handling and transport',
        items: [
          { name: 'Collection and sorting', text: 'Waste from locations is sorted and contained in closed, certified and covered skips to prevent secondary contamination.' },
          { name: 'Lifting', text: 'Skips are loaded and offloaded by crane or forklift, run by skilled, certified operators.' },
          { name: 'Transport', text: 'Legally compliant, fit-for-purpose low-bed trucks with proper documentation and trained drivers.' },
          { name: 'Decontamination', text: 'Skips are washed with degreasers after each use, and the wash water is treated at our facility.' },
        ],
      },
      {
        title: 'Treatment methods',
        items: [
          { name: 'Thermal desorption', text: 'An indirectly heated rotary drum heats contaminated material, without flame contact and without oxygen, until hydrocarbons vaporise. It runs at up to 450 °C (usually 380 °C), is explosion-proof and removes essentially all oil from solids and water.' },
          { name: 'Oil recovery and separation', text: 'Settling tanks separate floating oil from heavy sludge and solids. Oil is partly recovered and the water is treated to regulatory standards before discharge.' },
          { name: 'Incineration', text: 'Sludge and contaminated soil are incinerated at 900–1,300 °C, converting waste into ash, flue gas and heat.' },
          { name: 'Solidification and stabilisation', text: 'Solid waste is mixed with cement and water to form a hard, stable, rock-like mass.' },
          { name: 'Tank cleaning', text: 'Removal of sludge and residues from storage tanks, with the recovered material treated through the same process.' },
        ],
      },
    ],
    note: {
      title: 'Full paper trail',
      text: 'We prepare and keep the tracking and statutory documents for every waste consignment and incinerator run, so clients can show regulators exactly where their waste went.',
    },
    clients: 'Onshore and offshore operators, oilfield service companies and public and private organisations.',
    enquiry: 'quote',
  },
  {
    slug: 'water-treatment',
    title: 'Produced & Waste Water Treatment',
    short: 'Testing and treatment of produced water and effluent so it can be safely reinjected, reused or discharged.',
    icon: 'M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11ZM8.5 14.5h7',
    image: treatmentAerial,
    imageAlt: 'Aerial view of a water treatment plant with round settling tanks',
    gallery: [
      { src: clarifiers, alt: 'Two round clarifier tanks seen from above' },
      { src: waterTreatment, alt: 'Treatment basins seen from above' },
    ],
    intro: [
      'Produced water is the largest by-product of oil and gas recovery — a complex mix of oil, grease, dissolved solids, metals and other compounds whose quality varies with location and formation. Stricter rules on discharge have made its management a key part of the business.',
      'Xanthos Energy has the equipment and skills to manage and treat produced water and effluent. We assess water quality for each location, with samples tested and analysed in an accredited laboratory.',
    ],
    highlights: ['Water quality assessment', 'De-oiling and polishing', 'Onshore and offshore'],
    sections: [
      {
        title: 'Treatment goals',
        items: [
          { name: 'De-oiling', text: 'Removal of dispersed oil and grease.' },
          { name: 'Dissolved gases and NORM', text: 'Removal of dissolved gases and naturally occurring radioactive material.' },
          { name: 'Solids, salts and metals', text: 'Reducing total dissolved solids, organic carbon, hardness and metal ions so water can be reinjected without contaminating aquifers.' },
          { name: 'Disinfection and softening', text: 'Making water fit for reuse or safe discharge.' },
        ],
      },
    ],
    specs: [
      {
        name: 'MYCELX Advanced Coalescer',
        rows: [
          ['Removal', 'Up to 5,000 ppm inlet to 100–200 ppm outlet'],
          ['Flow rate', '2–500 gpm (about 17,000 bpd)'],
          ['Use', 'Onshore and offshore primary treatment'],
        ],
      },
      {
        name: 'MYCELX Advanced Separator',
        rows: [
          ['Removal', 'Up to 10,000 ppm inlet to 100–200 ppm outlet'],
          ['Solids', 'Sludge hopper removes larger solids'],
          ['Use', 'High oil and solids loads, onshore and offshore'],
        ],
      },
      {
        name: 'MYCELX RE-GEN',
        rows: [
          ['Removal', 'Up to 10,000 ppm inlet to 5–50 ppm outlet'],
          ['Solids', 'Down to 3 microns, single vessel'],
          ['Flow rate', 'Up to 1,000 gpm (38,000 bpd) per vessel'],
        ],
      },
    ],
    note: {
      title: 'Technology partners',
      text: 'We work with partners who build, own and operate leading treatment equipment for onshore and offshore effluent and produced water, combining physical, biological and chemical processes to suit each stream.',
    },
    clients: 'Upstream operators and production facilities.',
    enquiry: 'quote',
  },
  {
    slug: 'decommissioning',
    title: 'Decommissioning',
    short: 'Safe, responsible retirement of oil and gas assets, finished with full restoration of the environment.',
    icon: 'M4 20h16M6 20V10l4-3v13M14 20V4l4 3v13M9 12h.01M16 9h.01M16 13h.01',
    image: offshorePlatform,
    imageAlt: 'An offshore oil platform standing in open sea',
    gallery: [{ src: craneVessel, alt: 'A heavy-lift crane vessel at sea' }],
    intro: [
      'Xanthos Energy delivers asset decommissioning for the oil and gas industry. Our professionals combine skills, techniques and tools to retire assets safely and responsibly.',
      'Decommissioning draws on our wider capabilities — civil works, marine logistics, waste management and remediation — so that a site is fully restored once the asset is gone.',
    ],
    highlights: ['Safe dismantling', 'Waste handled end to end', 'Site restoration'],
    sections: [
      {
        title: 'How we work',
        items: [
          { name: 'Planning and safety', text: 'Clear scopes, method statements and safety controls before work begins.' },
          { name: 'Dismantling and removal', text: 'Removal of structures and equipment, with plant, cranes and marine support as needed.' },
          { name: 'Waste and contamination', text: 'Segregation, transport and treatment of all waste streams through our waste management service.' },
          { name: 'Restoration', text: 'Remediation and restoration so the environment is returned in good condition.' },
        ],
      },
    ],
    clients: 'Oil and gas operators and asset owners.',
    enquiry: 'quote',
  },
  {
    slug: 'civil-works',
    title: 'Civil Works & Facilities Maintenance',
    short: 'Buildings of every class — from homes to office complexes and schools — plus surveys, soil testing, design and maintenance.',
    badge: 'Construction',
    icon: 'M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6',
    image: blockFront,
    imageAlt: 'A completed classroom block with a red roof and green dado',
    gallery: [
      { src: hallInterior, alt: 'The finished interior of a multi-purpose hall' },
      { src: blueRoof, alt: 'School buildings with blue roofs around a courtyard' },
    ],
    intro: [
      'Xanthos Energy has wide experience building all classes of structures, from residential buildings to office complexes, schools and halls, using experienced personnel and building equipment of international standard.',
      'To make sure our structures stand the test of time, we also carry out the work around construction: feasibility studies, surveys, soil sampling and testing, foundation and architectural design, modelling and full turnkey delivery.',
    ],
    highlights: ['Design to handover', 'Schools, halls, offices, homes', 'Facilities maintenance'],
    sections: [
      {
        title: 'Services',
        items: [
          { name: 'Building construction', text: 'Residential, commercial, institutional and industrial buildings, delivered on scope and to standard.' },
          { name: 'Feasibility and design', text: 'Feasibility studies, architectural design and modelling.' },
          { name: 'Survey and soil testing', text: 'Site surveys, soil sampling and laboratory testing to inform foundation design.' },
          { name: 'Foundation design', text: 'Foundations engineered for the Niger Delta’s soft and low-lying ground.' },
          { name: 'Turnkey projects', text: 'One contractor from design through construction, finishing and handover.' },
          { name: 'Facilities maintenance', text: 'Ongoing maintenance of buildings and facilities for operators and institutions.' },
        ],
      },
    ],
    clients: 'Government agencies, intervention agencies, oil and gas operators, institutions and private developers.',
    enquiry: 'quote',
  },
];
