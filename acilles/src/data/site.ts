import type { ImageMetadata } from 'astro';

import classroomCompleted from '../assets/images/projects/classroom-block-completed.jpg';
import pavilion from '../assets/images/projects/open-pavilion.jpg';
import sanitationBlock from '../assets/images/projects/sanitation-block.jpg';
import sanitationRear from '../assets/images/projects/sanitation-block-rear.jpg';
import sanitationInterior from '../assets/images/projects/sanitation-interior.jpg';
import worktop from '../assets/images/projects/worktop-tiling.jpg';
import roofTrusses from '../assets/images/projects/roof-trusses.jpg';
import blockworkWalls from '../assets/images/projects/blockwork-walls.jpg';
import foundation from '../assets/images/projects/foundation-blockwork.jpg';
import fenceWorks from '../assets/images/projects/perimeter-fence-works.jpg';
import fence from '../assets/images/projects/perimeter-fence.jpg';
import siteRoad from '../assets/images/projects/site-road-and-fence.jpg';
import fenceFinished from '../assets/images/projects/perimeter-fence-finished.jpg';
import fenceRoadside from '../assets/images/projects/perimeter-fence-roadside.jpg';

import farmerField from '../assets/images/stock/farmer-field.jpg';
import maizeField from '../assets/images/stock/maize-field.jpg';
import cocoaPods from '../assets/images/stock/cocoa-pods-tree.jpg';
import excavatorSite from '../assets/images/stock/excavator-site.jpg';

import editable from './editable.json';

/**
 * Contact details, taglines, the notice banner and news come from
 * editable.json, which the Group Hub edits (Websites > Edit website).
 */
export const site = editable;
const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

export const company = {
  name: 'Acilles International Limited',
  shortName: 'Acilles International',
  tagline: editable.tagline,
  strapline: editable.strapline,
  promise: ['Expertise', 'Reliability', 'Sustainability'],
  rc: '6884790',
  incorporated: '22 February 2023',
  foundingDate: '2023-02-22',
  address: editable.contact.address,
  addressShort: editable.contact.addressShort,
  phones: editable.contact.phones.map((p) => ({ label: p, href: telHref(p) })),
  whatsapp: `https://wa.me/${editable.contact.whatsapp}`,
  email: editable.contact.email,
  /** Staff email login. Set once company email is set up; the "Staff Webmail" link is hidden while empty. */
  webmail: '',
  mapQuery: editable.contact.mapQuery,
  sisters: [
    { name: 'Xanthos Farms', url: 'https://www.xanthosfarms.com' },
    { name: 'Xanthos Energy', url: 'https://www.xanthosenergy.org' },
  ],
};

/** Who handles which kind of enquiry (used by the contact form). All go to the main inbox for now. */
export const contacts = [
  { key: 'general', label: 'General enquiry', team: 'General enquiries', email: company.email },
  { key: 'quote', label: 'Construction or contract quote', team: 'Projects team', email: company.email },
  { key: 'supply', label: 'Procurement and supply', team: 'Procurement team', email: company.email },
  { key: 'property', label: 'Property management', team: 'Real estate team', email: company.email },
  { key: 'partnership', label: 'Partnership, tender or procurement', team: 'Office of the Executive Director', email: company.email },
] as const;

export const nav = [
  { label: 'About', href: '/about/' },
  { label: 'Services', href: '/services/' },
  { label: 'Projects', href: '/projects/' },
  { label: 'Quality & HSE', href: '/hse/' },
];

export const leadership = [
  { name: 'Mr. Jessie D. Allen-Ameri', role: 'Executive Director' },
  { name: 'Mrs. Ebi Akweley Ameri', role: 'Director' },
];

export const values = [
  { name: 'Safety', text: 'Safety is the mindset we establish before any operation, passed from top to bottom for our employees, partners, clients and communities.' },
  { name: 'Integrity', text: 'We treat stakeholders with respect, honesty and openness. We say what we mean, do what we say and follow global best practice.' },
  { name: 'Quality service', text: 'Our operations follow international standards so that we meet or exceed what our clients expect.' },
  { name: 'Customer satisfaction', text: 'We sit on the same side of the table as our clients, focused on solving the problem in front of us.' },
  { name: 'Teamwork', text: 'Work goes to the people best qualified to do it. When we empower each other, we deliver on our promises.' },
];

export const compliance = [
  { doc: 'Certificate of Incorporation', body: 'Corporate Affairs Commission (CAC)', status: `RC ${company.rc} · Incorporated ${company.incorporated}` },
  { doc: 'Tax Clearance Certificate', body: 'Nigeria Revenue Service (Yenagoa ETO)', status: 'Issued August 2026' },
  { doc: 'Interim Registration Report', body: 'Bureau of Public Procurement (BPP)', status: 'Valid to 31 Dec 2026' },
  { doc: 'Pension compliance', body: 'National Pension Commission (PenCom)', status: 'Compliant' },
];

/** Plant available to our projects through our equipment leasing partner. */
export const equipment = [
  { name: 'Bulldozers', detail: 'Caterpillar D7 and D-series' },
  { name: 'Excavators', detail: 'Caterpillar' },
  { name: 'Wheel loaders', detail: 'Caterpillar 966 and 950' },
  { name: 'Motor graders', detail: 'For road and site formation' },
  { name: 'Compactor and vibrating rollers', detail: 'Caterpillar 815 compactor, vibrating rollers' },
  { name: 'Asphalt plant and paving machine', detail: 'With bitumen sprayer, chip spreaders and bitumen storage' },
  { name: 'Mobile crane and crane lorries', detail: 'For lifting on building and civil sites' },
  { name: 'Tippers and low-bed trailers', detail: 'Haulage of materials and plant' },
  { name: 'Concrete mixers and dumpers', detail: 'For on-site concrete work' },
  { name: 'Water drilling rigs and tankers', detail: 'Boreholes and site water supply' },
];

export const projects = [
  {
    title: 'NCDMB ICT Centre',
    client: 'Nigerian Content Development and Monitoring Board (NCDMB)',
    location: 'Community Secondary School, Ikuru Town, Andoni LGA, Rivers State',
    scope: 'Delivery of an ICT centre for the Board’s education programme.',
    tag: 'ICT · Construction',
  },
  {
    title: 'School of Management Science building',
    client: 'Federal Polytechnic Ekowe',
    location: 'Bayelsa State',
    scope: 'Construction of a building with two halls, four classrooms, a conference room, four offices and conveniences.',
    tag: 'Construction',
  },
  {
    title: 'External works and landscaping, Science Laboratory Technology building',
    client: 'Federal Polytechnic Ekowe',
    location: 'Bayelsa State',
    scope: 'External works and landscaping around a one-storey laboratory building.',
    tag: 'Civil works',
  },
  {
    title: 'Two-storey classroom block',
    client: 'Adamawa State Universal Basic Education Board',
    location: 'Malabu Primary School, Adamawa State',
    scope: 'Construction of a two-storey classroom block with furniture and a toilet block, under a special intervention project.',
    tag: 'Construction',
  },
  {
    title: 'Flood control works',
    client: 'Federal Ministry of Environment',
    location: 'Nigeria',
    scope: 'Flood control of water at a community site, completed within a one-month programme.',
    tag: 'Civil works',
  },
  {
    title: 'Office furniture and equipment',
    client: 'Stan & Deka Resources Ltd',
    location: 'Headquarters office, Abuja',
    scope: 'Supply of tables, workstations, chairs, printers, televisions, fridges, a generator and office accessories.',
    tag: 'Procurement',
  },
];

export const gallery: { src: ImageMetadata; alt: string; caption: string }[] = [
  { src: classroomCompleted, alt: 'A completed single-storey classroom block painted yellow with a green roof and a UBEC project signboard', caption: 'Classroom block, completed' },
  { src: pavilion, alt: 'An open-sided building with a steel roof, steel railings and water tanks', caption: 'Open-sided pavilion with steel roof' },
  { src: sanitationBlock, alt: 'A finished sanitation block with cream walls and a green roof', caption: 'Sanitation block' },
  { src: roofTrusses, alt: 'Steel roof trusses being fixed on a blockwork building', caption: 'Roof trusses going up' },
  { src: fenceFinished, alt: 'A long finished perimeter wall painted cream with a red base', caption: 'Perimeter wall, finished' },
  { src: blockworkWalls, alt: 'Blockwork walls of a building rising on site', caption: 'Blockwork in progress' },
  { src: sanitationInterior, alt: 'Tiled interior of a sanitation block with aluminium cubicle partitions', caption: 'Sanitation block, interior finishes' },
  { src: siteRoad, alt: 'A graded laterite site road in front of a blockwork perimeter wall', caption: 'Site road and perimeter wall' },
  { src: worktop, alt: 'A worker tiling a concrete worktop', caption: 'Worktop tiling' },
  { src: foundation, alt: 'Foundation blockwork with steel starter bars on a building site', caption: 'Foundation blockwork' },
  { src: fenceRoadside, alt: 'A finished perimeter wall beside a road with a project signboard', caption: 'Perimeter wall, roadside' },
  { src: sanitationRear, alt: 'The rear wall of a sanitation block with high windows', caption: 'Sanitation block, rear' },
  { src: fenceWorks, alt: 'An unfinished blockwork perimeter wall beside a building', caption: 'Perimeter wall under construction' },
  { src: fence, alt: 'A long blockwork perimeter wall with buildings behind it', caption: 'Perimeter wall, blockwork complete' },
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
  /** Optional: services without a photo show a branded icon panel instead. */
  image?: ImageMetadata;
  imageAlt?: string;
  gallery?: { src: ImageMetadata; alt: string }[];
  highlights: string[];
  sections: ServiceSection[];
  note?: { title: string; text: string };
  clients?: string;
  enquiry: (typeof contacts)[number]['key'];
}

export const services: Service[] = [
  {
    slug: 'construction',
    title: 'Construction & Facilities Maintenance',
    short: 'Buildings of every class, from homes to office complexes, schools and institutional blocks, delivered from design to handover.',
    badge: 'Core',
    icon: 'M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6',
    image: classroomCompleted,
    imageAlt: 'A completed classroom block painted yellow with a green roof',
    gallery: [
      { src: roofTrusses, alt: 'Steel roof trusses being fixed on a blockwork building' },
      { src: pavilion, alt: 'An open-sided building with a steel roof and railings' },
    ],
    intro: [
      'Acilles International builds all classes of structures, from residential buildings to office complexes, schools and institutional buildings. We do it with experienced personnel, building machines and tools of international standard.',
      'To make sure our structures stand the test of time, we also handle the work around construction: feasibility studies, architectural design, modelling and full turnkey delivery.',
    ],
    highlights: ['Residential, commercial, institutional', 'Design to handover', 'Facilities maintenance'],
    sections: [
      {
        title: 'Services',
        items: [
          { name: 'Building construction', text: 'Residential, commercial, institutional and industrial buildings, delivered on scope and to standard.' },
          { name: 'Feasibility and design', text: 'Feasibility studies, architectural design and modelling before a block is laid.' },
          { name: 'Turnkey projects', text: 'One contractor from design through construction, finishing and handover.' },
          { name: 'Finishes and services', text: 'Roofing, tiling, partitions, sanitary fittings and the details that make a building usable.' },
          { name: 'Facilities maintenance', text: 'Planned and corrective maintenance of buildings for institutions and private owners.' },
          { name: 'Sustainable practice', text: 'Construction methods chosen for durability and low waste.' },
        ],
      },
    ],
    clients: 'Government agencies, intervention agencies, schools and institutions, and private developers.',
    enquiry: 'quote',
  },
  {
    slug: 'general-contracting',
    title: 'General Contracting & Civil Works',
    short: 'End-to-end contracting for projects of every size: perimeter walls, external works, site roads, landscaping and flood control.',
    icon: 'M4 20h16M6 20l3-9h6l3 9M9 11V6h6v5M12 3v3',
    image: fenceFinished,
    imageAlt: 'A long finished perimeter wall painted cream with a red base',
    gallery: [
      { src: siteRoad, alt: 'A graded site road in front of a blockwork perimeter wall' },
      { src: excavatorSite, alt: 'An excavator working on a construction site' },
    ],
    intro: [
      'We offer end-to-end contracting across many kinds of work, managing every phase from planning to completion. Our commitment is to deliver on time and within budget, whatever the scale or complexity of the project.',
      'Through our equipment leasing partner we can mobilise earthmoving, paving, lifting and haulage plant for civil works.',
    ],
    highlights: ['Planning to completion', 'On time, within budget', 'Heavy plant available'],
    sections: [
      {
        title: 'What we deliver',
        items: [
          { name: 'Perimeter walls and fencing', text: 'Block walls, gates and fencing for schools, estates, offices and facilities.' },
          { name: 'External works and landscaping', text: 'Paving, drainage, walkways and landscaping around new and existing buildings.' },
          { name: 'Site roads', text: 'Site clearing, formation, grading and road works with our partner’s plant.' },
          { name: 'Flood control', text: 'Drainage and flood control works that protect sites and communities.' },
          { name: 'Project management', text: 'Programmes of work, supervision and reporting from mobilisation to handover.' },
          { name: 'Local content', text: 'Skilled and unskilled labour from host communities wherever possible.' },
        ],
      },
    ],
    clients: 'Federal and state agencies, institutions, companies and private clients.',
    enquiry: 'quote',
  },
  {
    slug: 'procurement-supply',
    title: 'Procurement, Supply & Import/Export',
    short: 'Office furniture, equipment and accessories supplied and installed, plus import, export and manufacturer representation.',
    icon: 'M3 7l9-4 9 4-9 4-9-4Zm0 0v10l9 4 9-4V7M12 11v10',
    intro: [
      'Acilles International sources and supplies the goods organisations need to run: office furniture and accessories, electronics and appliances, and power equipment, delivered and installed.',
      'We also trade in import and export, and hold manufacturer’s representation in Nigeria for a builder of marine vessels including tugboats, barges and houseboats.',
    ],
    highlights: ['Furniture and accessories', 'Office equipment and power', 'Manufacturer representation'],
    sections: [
      {
        title: 'What we supply',
        items: [
          { name: 'Office furniture', text: 'Tables, workstations, chairs and storage for offices, schools and institutions.' },
          { name: 'Office equipment', text: 'Printers, televisions, fridges and other equipment and accessories.' },
          { name: 'Power', text: 'Generators supplied and installed for offices and sites.' },
          { name: 'Import and export', text: 'Sourcing of goods from abroad and trade in Nigerian products.' },
          { name: 'Marine vessels', text: 'Tugboats, barges and houseboats through our manufacturer’s representation.' },
        ],
      },
    ],
    clients: 'Companies, government agencies, schools and institutions.',
    enquiry: 'supply',
  },
  {
    slug: 'agro-allied',
    title: 'Agro & Allied Business',
    short: 'Sustainable farming, quality seeds and eco-friendly inputs, and supply chains that connect producers to markets.',
    badge: 'Agribusiness',
    icon: 'M12 21v-9m0 0C12 8 9 5 4 5c0 4 3 7 8 7Zm0 0c0-4 3-7 8-7 0 4-3 7-8 7Z',
    image: farmerField,
    imageAlt: 'A farmer walking through a green crop field',
    gallery: [
      { src: maizeField, alt: 'Rows of young maize in a field' },
      { src: cocoaPods, alt: 'Cocoa pods ripening on the tree' },
    ],
    intro: [
      'Acilles International is committed to transforming agricultural landscapes through sustainable farming practice and better supply chains, from cultivation to distribution.',
      'We support farmers with modern technology, quality seeds and eco-friendly fertilisers for high yields and good stewardship of the land, and we connect producers to markets openly and efficiently. It is our contribution to food security and rural development.',
    ],
    highlights: ['Cultivation to distribution', 'Quality seeds and inputs', 'Food security'],
    sections: [
      {
        title: 'What we do',
        items: [
          { name: 'Cultivation', text: 'Crop production using sustainable practices.' },
          { name: 'Farm inputs', text: 'Quality seeds and eco-friendly fertilisers for farmers.' },
          { name: 'Supply chain', text: 'Aggregation and distribution that connects producers to markets.' },
          { name: 'Rural development', text: 'Work that creates jobs and income in farming communities.' },
        ],
      },
    ],
    note: {
      title: 'Part of the Xanthos family',
      text: 'For plantation development, nurseries and farm consultancy, our sister company Xanthos Farms works across Bayelsa and Cross River States.',
    },
    clients: 'Farmers, cooperatives, processors, buyers and development programmes.',
    enquiry: 'general',
  },
  {
    slug: 'ict-solutions',
    title: 'ICT Solutions',
    short: 'Custom software, cybersecurity and IT consulting, and ICT centres built and equipped for schools and organisations.',
    icon: 'M3 5h18v11H3zM8 21h8M12 16v5',
    intro: [
      'We help organisations work better with technology: software built around how they work, systems kept secure, and advice that fits their budget and goals.',
      'Our ICT work includes delivering an ICT centre for the Nigerian Content Development and Monitoring Board at a community secondary school in Rivers State.',
    ],
    highlights: ['Custom software', 'Cybersecurity', 'ICT centres'],
    sections: [
      {
        title: 'Services',
        items: [
          { name: 'Software development', text: 'Custom applications and websites built for the way an organisation works.' },
          { name: 'Cybersecurity', text: 'Assessment and protection of systems, data and networks.' },
          { name: 'IT consulting', text: 'Independent advice on systems, equipment and digital projects.' },
          { name: 'ICT centres', text: 'Rooms built or fitted out, equipped and networked for schools and communities.' },
        ],
      },
    ],
    clients: 'Government agencies, schools, companies and organisations.',
    enquiry: 'general',
  },
  {
    slug: 'real-estate',
    title: 'Real Estate & Property Management',
    short: 'End-to-end property and facility management for individual, corporate and institutional owners, with clear reporting.',
    icon: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-5h4v5',
    intro: [
      'Our real estate management division looks after residential estates, commercial complexes, mixed-use developments and land for individual, corporate and institutional owners.',
      'We combine local market knowledge with disciplined, process-driven management to protect and grow the value of every property in our care. Owners get transparent reporting, proactive maintenance and reliable rent administration.',
    ],
    highlights: ['Property and facility management', 'Tenancy and leases', 'Owner reporting'],
    sections: [
      {
        title: 'Property and facility management',
        items: [
          { name: 'Day-to-day management', text: 'Residential, commercial and mixed-use properties.' },
          { name: 'Maintenance', text: 'Preventive and corrective maintenance, coordinated and recorded.' },
          { name: 'Service providers', text: 'Security, cleaning and technical maintenance contractors managed for you.' },
          { name: 'Compliance', text: 'Health, safety and regulatory oversight.' },
        ],
      },
      {
        title: 'Tenancy and lease administration',
        items: [
          { name: 'Tenants', text: 'Sourcing, screening and onboarding.' },
          { name: 'Leases', text: 'Negotiation, documentation and renewals.' },
          { name: 'Rent', text: 'Collection, escalation tracking and arrears management.' },
          { name: 'Relations', text: 'Tenant relations and dispute resolution.' },
        ],
      },
      {
        title: 'Advisory and reporting',
        items: [
          { name: 'Advisory', text: 'Valuation guidance, market analysis, and support to buy or sell property.' },
          { name: 'Development support', text: 'Feasibility studies and project monitoring for new developments.' },
          { name: 'Service charges', text: 'Budgeting and administration of service charges.' },
          { name: 'Owner reports', text: 'Regular financial and occupancy reports, with audit-ready records.' },
        ],
      },
      {
        title: 'Our approach',
        steps: true,
        items: [
          { name: 'Onboarding', text: 'We take on the property and assess its condition.' },
          { name: 'Management plan', text: 'A plan tailored to the property and the owner’s goals.' },
          { name: 'Day-to-day running', text: 'Maintenance, tenants and rent handled every day.' },
          { name: 'Review', text: 'Regular performance reviews with the owner.' },
        ],
      },
    ],
    clients: 'Property owners, investors, companies and institutions.',
    enquiry: 'property',
  },
];

