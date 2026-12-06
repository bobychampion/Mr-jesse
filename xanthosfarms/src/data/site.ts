import type { ImageMetadata } from 'astro';

import palmPlantation from '../assets/images/palm-plantation.jpg';
import palmTractor from '../assets/images/palm-tractor.jpg';
import palmFruitGround from '../assets/images/palm-fruit-ground.jpg';
import palmFruitCluster from '../assets/images/palm-fruit-cluster.jpg';
import rubberPlantation from '../assets/images/rubber-plantation.jpg';
import rubberTapping from '../assets/images/rubber-tapping.jpg';
import rubberLatexCup from '../assets/images/rubber-latex-cup.jpg';
import cocoaPodsTree from '../assets/images/cocoa-pods-tree.jpg';
import cocoaBeansHands from '../assets/images/cocoa-beans-hands.jpg';
import cocoaPods from '../assets/images/cocoa-pods.jpg';
import maizeField from '../assets/images/maize-field.jpg';
import maizeCob from '../assets/images/maize-cob.jpg';
import maizeDriedCobs from '../assets/images/maize-dried-cobs.jpg';
import farmerField from '../assets/images/farmer-field.jpg';
import consultancy from '../assets/images/consultancy-field.jpg';
import nursery from '../assets/images/nursery.jpg';
import excavatorTruck from '../assets/images/excavator-truck.jpg';
import roadConstruction from '../assets/images/road-construction.jpg';
import excavatorSite from '../assets/images/excavator-site.jpg';

import editable from './editable.json';

/**
 * Contact details, taglines, the notice banner and news come from
 * editable.json, which the Group Hub edits (Websites > Edit website).
 */
export const site = editable;
const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

export const company = {
  name: 'Xanthos Farms Limited',
  shortName: 'Xanthos Farms',
  tagline: editable.tagline,
  strapline: editable.strapline,
  rc: '1997515',
  incorporated: '10 November 2022',
  address: editable.contact.address,
  addressShort: editable.contact.addressShort,
  phone: editable.contact.phones[0],
  phoneHref: telHref(editable.contact.phones[0]),
  phones: editable.contact.phones.map((p) => ({ label: p, href: telHref(p) })),
  whatsapp: `https://wa.me/${editable.contact.whatsapp}`,
  email: editable.contact.email,
  /** Staff email login (cPanel webmail on Namecheap). Use the bare login address, never a link containing a cpsess session token. */
  webmail: 'https://server265.web-hosting.com:2096/',
  operatingAreas: ['Nembe', 'Ogbia', 'Yenagoa'],
  /** States where the company operates (shown across the site). */
  states: ['Bayelsa State', 'Cross River State'],
  presence: 'Bayelsa and Cross River States',
  mapQuery: editable.contact.mapQuery,
};

/** Who handles which kind of enquiry (used by the contact form and contact page). */
export const contacts = [
  {
    key: 'general',
    label: 'General enquiry',
    team: 'General enquiries',
    email: 'info@xanthosfarms.com',
  },
  {
    key: 'partnership',
    label: 'Partnership or investment',
    team: 'Partnerships & investment — Office of the MD/CEO',
    email: 'jessie.ameri@xanthosfarms.com',
  },
  {
    key: 'finance',
    label: 'Quotes, invoices or procurement',
    team: 'Finance & Administration',
    email: 'nimi.noah@xanthosfarms.com',
  },
  {
    key: 'produce',
    label: 'Palm oil, rubber, cocoa or maize',
    team: 'Produce sales',
    email: 'info@xanthosfarms.com',
  },
  {
    key: 'construction',
    label: 'Civil construction project',
    team: 'Civil construction',
    email: 'info@xanthosfarms.com',
  },
] as const;

export const nav = [
  { label: 'About', href: '/about/' },
  { label: 'Services', href: '/services/' },
  { label: 'Products', href: '/products/' },
  { label: 'Partner With Us', href: '/partner/' },
  { label: 'Sustainability', href: '/sustainability/' },
  { label: 'Compliance', href: '/compliance/' },
  ...(editable.news.length ? [{ label: 'News', href: '/news/' }] : []),
];

export const values = [
  { name: 'Sustainability', text: 'Eco-friendly practices that preserve soil, water and biodiversity for future generations.' },
  { name: 'Quality', text: 'Excellence in every product and service — from seedling to finished oil, from estate to finished road.' },
  { name: 'Innovation', text: 'Technology and research applied to improve productivity, traceability and efficiency.' },
  { name: 'Community', text: 'Supporting local farmers and creating jobs and economic opportunity in host communities.' },
  { name: 'Integrity', text: 'Transparency, fairness and full regulatory compliance in all our dealings.' },
];

export const strengths = [
  { name: 'Integrated value chain', text: 'From nursery and plantation to mill, and from farm to market, we reduce handoffs and protect quality.' },
  { name: 'Tradition plus technology', text: 'Traditional farming knowledge combined with modern, precision-based practices.' },
  { name: 'Diversified services', text: 'Agriculture and civil construction under one roof, supporting both production and infrastructure.' },
  { name: 'Community impact', text: 'Local partnerships, training, fair-trade off-take and local employment.' },
  { name: 'Compliance-ready', text: 'Current statutory clearances (tax, pension, NSITF, ITF) and registration on the national contractors database.' },
  { name: 'Market-driven', text: 'Products and services shaped by buyer and client requirements in domestic and export markets.' },
];

export const leadership = [
  { name: 'Dr. Allen-Ameri Jessie Domokuma', role: 'Managing Director / CEO', creds: 'PhD, MSc · over 15 years’ experience', email: 'jessie.ameri@xanthosfarms.com' },
  { name: 'Jerome Dieah Uriah', role: 'Head of Agronomy', creds: 'MSc, BSc · over 15 years’ experience' },
  { name: 'Clark Samson Esotukuku', role: 'Head of Aquaculture', creds: 'Postgraduate, BSc · over 10 years’ experience', email: 'clark.samson@xanthosfarms.com' },
  { name: 'Engr. Chukwuma Dominic Nduka', role: 'Civil Works / Project Engineer', creds: 'COREN, MSc, BSc · over 10 years’ experience' },
  { name: 'Matthew Nimiworimini Noah', role: 'Finance & Administration', creds: 'ACA, BSc · over 10 years’ experience', email: 'nimi.noah@xanthosfarms.com' },
];

export const compliance = [
  { doc: 'Certificate of Incorporation', body: 'Corporate Affairs Commission (CAC)', status: 'RC 1997515 · Incorporated 10 Nov 2022' },
  { doc: 'Tax Clearance Certificate', body: 'Nigeria Revenue Service (Yenagoa ETO)', status: 'Valid to 31 Dec 2026' },
  { doc: 'Pension Clearance Certificate', body: 'National Pension Commission (PenCom)', status: 'Valid to 31 Dec 2026' },
  { doc: 'ECS Clearance Certificate', body: 'Nigeria Social Insurance Trust Fund (NSITF)', status: 'Valid to 31 Dec 2026' },
  { doc: 'Certificate of Compliance', body: 'Industrial Training Fund (ITF)', status: 'Valid to 31 Dec 2026' },
  { doc: 'Interim Registration Report', body: 'Bureau of Public Procurement (BPP)', status: 'Valid to 31 Dec 2026' },
];

export interface ServiceSection {
  title: string;
  items: { name: string; text: string }[];
}

export interface Service {
  slug: string;
  title: string;
  short: string;
  badge?: string;
  intro: string[];
  image: ImageMetadata;
  imageAlt: string;
  gallery: { src: ImageMetadata; alt: string }[];
  sections: ServiceSection[];
  markets?: string;
  note?: { title: string; text: string };
  enquiry: string;
}

export const services: Service[] = [
  {
    slug: 'oil-palm',
    title: 'Oil Palm Farming & Milling',
    short: 'Our core business: a fully integrated oil palm value chain, from improved tenera seedlings to crude palm oil and kernels.',
    badge: 'Core business',
    intro: [
      'Oil palm is the heart of Xanthos Farms. Nigeria’s demand for palm oil and its derivatives — across households, food processing, soap and cosmetics, and animal feed — continues to outstrip domestic supply, and the humid, high-rainfall climate of the Niger Delta is well suited to the crop.',
      'We are building a fully integrated oil palm value chain, from the nursery to the mill.',
    ],
    image: palmPlantation,
    imageAlt: 'Rows of mature oil palm trees in a plantation',
    gallery: [
      { src: palmFruitCluster, alt: 'Cluster of ripe red oil palm fruit' },
      { src: palmTractor, alt: 'Tractor and trailer on a track through a palm plantation' },
      { src: palmFruitGround, alt: 'Loose ripe palm fruits on the ground' },
    ],
    sections: [
      {
        title: 'Plantation development',
        items: [
          { name: 'Land preparation and survey', text: 'Site selection, clearing, surveying, soil testing and planting layout design.' },
          { name: 'Nursery operations', text: 'Pre-nursery and main-nursery production using improved, high-yielding (tenera) seedlings from accredited sources such as the Nigerian Institute for Oil Palm Research (NIFOR).' },
          { name: 'Establishment and field maintenance', text: 'Planting, cover cropping, weed and pest management, pruning, and fertiliser programmes based on soil and leaf analysis.' },
          { name: 'Harvesting and evacuation', text: 'Scheduled harvesting of ripe fresh fruit bunches (FFB), with prompt evacuation to the mill to preserve oil quality.' },
        ],
      },
      {
        title: 'Milling and processing',
        items: [
          { name: 'Fresh fruit bunch processing', text: 'Sterilisation, threshing, digestion, pressing and clarification to produce crude palm oil (CPO).' },
          { name: 'Palm kernel recovery', text: 'Separation and cracking to produce palm kernels and by-products such as kernel cake and shell.' },
          { name: 'Custom milling (toll processing)', text: 'Milling services for smallholder and neighbouring farmers who do not own processing equipment.' },
          { name: 'Quality control', text: 'Monitoring of free fatty acid (FFA) levels, moisture and impurities so that oil meets buyer specifications.' },
        ],
      },
      {
        title: 'Outgrower and community partnerships',
        items: [
          { name: 'Inputs and training', text: 'Supply of seedlings, inputs and agronomic training to smallholder oil palm farmers.' },
          { name: 'Guaranteed off-take', text: 'Off-take arrangements that guarantee farmers a market for their fruit, with fair, transparent pricing.' },
        ],
      },
    ],
    markets: 'Edible-oil refiners, soap and oleochemical manufacturers, feed millers, traders and local retail markets.',
    note: {
      title: 'Sustainability',
      text: 'Responsible land use, avoidance of high-conservation-value areas, use of mill by-products (shell, fibre and empty fruit bunches) as mulch, compost or boiler fuel, and responsible effluent management.',
    },
    enquiry: 'produce',
  },
  {
    slug: 'rubber',
    title: 'Rubber Plantation',
    short: 'Rubber estates for natural rubber — latex and cup lump — supplied to processors and manufacturers.',
    badge: 'Estate crop',
    intro: [
      'Rubber is one of the major estate crops we are developing. Nigeria has a long history of natural rubber production, and the high rainfall and deep soils of the Niger Delta and Cross River State suit the crop.',
      'Our approach mirrors our oil palm work: improved planting material, careful field management and a reliable route to market.',
    ],
    image: rubberPlantation,
    imageAlt: 'A track running between long rows of rubber trees',
    gallery: [
      { src: rubberTapping, alt: 'Tapped rubber trees with collection cups' },
      { src: rubberLatexCup, alt: 'Latex collecting in a cup on a tapped rubber tree' },
    ],
    sections: [
      {
        title: 'Estate development',
        items: [
          { name: 'Land preparation and survey', text: 'Site selection, clearing, surveying, soil testing and planting layout design.' },
          { name: 'Improved planting material', text: 'High-yielding clones from accredited sources such as the Rubber Research Institute of Nigeria (RRIN).' },
          { name: 'Establishment and maintenance', text: 'Cover cropping, weed and disease control, and fertiliser programmes through the immature years.' },
          { name: 'Tapping', text: 'Trained tappers and scheduled tapping systems that protect tree health and long-term yield.' },
        ],
      },
      {
        title: 'Products',
        items: [
          { name: 'Field latex', text: 'Collected cleanly and handled promptly to protect quality.' },
          { name: 'Cup lump', text: 'Naturally coagulated rubber, kept clean and free of contaminants for processors.' },
        ],
      },
    ],
    markets: 'Rubber processors, crumb-rubber factories, and manufacturers of tyres, footwear and other rubber goods.',
    enquiry: 'produce',
  },
  {
    slug: 'cocoa',
    title: 'Cocoa Plantation',
    short: 'Cocoa estates producing well-fermented, properly dried beans for processors and exporters.',
    badge: 'Estate crop',
    intro: [
      'Cocoa is one of Nigeria’s leading agricultural exports, and Cross River State is among the country’s main cocoa-growing areas.',
      'We are developing cocoa estates focused on bean quality at every step, from the pod to the bag.',
    ],
    image: cocoaPodsTree,
    imageAlt: 'Ripe cocoa pods hanging from a cocoa tree',
    gallery: [
      { src: cocoaBeansHands, alt: 'Hands holding dried cocoa beans' },
      { src: cocoaPods, alt: 'Harvested cocoa pods' },
    ],
    sections: [
      {
        title: 'Estate development',
        items: [
          { name: 'Improved seedlings', text: 'Productive, disease-tolerant varieties from accredited sources such as the Cocoa Research Institute of Nigeria (CRIN).' },
          { name: 'Shade management', text: 'Balanced shade during establishment, often provided by intercropped food crops and shade trees.' },
          { name: 'Field maintenance', text: 'Pruning, weed control, integrated pest and disease management, and soil-led fertiliser programmes.' },
        ],
      },
      {
        title: 'Harvest and post-harvest',
        items: [
          { name: 'Harvesting', text: 'Regular picking of ripe pods and careful pod breaking to protect the beans.' },
          { name: 'Fermentation', text: 'Controlled fermentation that develops flavour and meets buyer specifications.' },
          { name: 'Drying and storage', text: 'Drying to a safe moisture level, clean bagging and traceable lots.' },
        ],
      },
    ],
    markets: 'Cocoa processors, licensed buying agents and exporters.',
    enquiry: 'produce',
  },
  {
    slug: 'maize',
    title: 'Maize Farming',
    short: 'Maize grown at scale for feed millers, food processors and grain markets.',
    intro: [
      'Maize is a staple food and the backbone of Nigeria’s poultry and livestock feed industry.',
      'We are developing large-scale maize production to supply these markets reliably, alongside our tree-crop estates.',
    ],
    image: maizeField,
    imageAlt: 'A large field of green maize under a blue sky',
    gallery: [
      { src: maizeCob, alt: 'A ripe maize cob' },
      { src: maizeDriedCobs, alt: 'Dried maize cobs after harvest' },
    ],
    sections: [
      {
        title: 'Production',
        items: [
          { name: 'Improved seed', text: 'High-yielding, certified seed suited to local conditions.' },
          { name: 'Mechanised operations', text: 'Mechanised land preparation and planting for timely, uniform stands.' },
          { name: 'Crop protection', text: 'Nutrient management and integrated pest management, including control of fall armyworm.' },
          { name: 'Rotation and intercropping', text: 'Maize fits crop rotations and can be intercropped in young tree-crop estates for early income.' },
        ],
      },
      {
        title: 'Harvest and post-harvest',
        items: [
          { name: 'Harvest and shelling', text: 'Timely harvest and shelling to reduce field losses.' },
          { name: 'Drying and storage', text: 'Drying to a safe moisture level and clean storage to prevent mould and aflatoxin.' },
        ],
      },
    ],
    markets: 'Feed millers, poultry farms, food and beverage processors, and grain traders.',
    enquiry: 'produce',
  },
  {
    slug: 'agricultural-services',
    title: 'General Agricultural Services',
    short: 'Consultancy, training, quality agro-inputs and contract farming for farmers, agribusinesses and communities.',
    intro: [
      'Beyond our own production, we support farmers, agribusinesses and communities through tailored services — drawing on the same agronomy expertise we use on our own estates.',
    ],
    image: farmerField,
    imageAlt: 'A farmer tending crops in a green field',
    gallery: [
      { src: nursery, alt: 'Young seedlings growing in a nursery' },
      { src: consultancy, alt: 'Agronomist with a laptop in a crop field' },
    ],
    sections: [
      {
        title: 'Our services',
        items: [
          { name: 'Farm consultancy', text: 'Expert advice on crop and livestock management, soil testing, farm planning and yield optimisation, including feasibility studies for oil palm, rubber, cocoa and maize ventures.' },
          { name: 'Training programmes', text: 'Capacity-building workshops for farmers in modern techniques, good agricultural practices, record keeping and sustainable farming.' },
          { name: 'Agro-input supply', text: 'Supply of quality seeds, seedlings, fertilisers and agrochemicals to enhance productivity.' },
          { name: 'Contract farming', text: 'Partnerships with local farmers to expand production while ensuring fair trade practices and guaranteed off-take.' },
        ],
      },
    ],
    enquiry: 'general',
  },
  {
    slug: 'civil-construction',
    title: 'Civil Construction',
    short: 'Roads, drainage, earthworks, buildings and agro-industrial facilities for our own projects and for public and private clients.',
    intro: [
      'Xanthos Farms extends its capability to civil construction — a natural complement to agribusiness, where roads, drainage, buildings and processing facilities determine how efficiently a farm or mill can operate.',
      'We offer these services both to our own projects and to third-party clients in the public and private sectors.',
    ],
    image: excavatorTruck,
    imageAlt: 'An excavator loading soil into a dump truck on a construction site',
    gallery: [
      { src: roadConstruction, alt: 'Road under construction' },
      { src: excavatorSite, alt: 'Excavator working on a cleared site' },
    ],
    sections: [
      {
        title: 'Service areas',
        items: [
          { name: 'Roads and access', text: 'Construction and rehabilitation of access roads, farm-to-market roads, culverts and bridges.' },
          { name: 'Drainage and earthworks', text: 'Site clearing and grading, land reclamation and sand filling, drainage channels and erosion control — especially relevant in the Niger Delta’s low-lying terrain.' },
          { name: 'Buildings and structures', text: 'Residential, commercial and industrial buildings; offices, warehouses, stores and staff quarters; fencing and gatehouses.' },
          { name: 'Agro-industrial facilities', text: 'Oil palm mill buildings and plant foundations, crop drying and storage facilities, warehouses and processing sheds.' },
          { name: 'Water and utilities', text: 'Boreholes, water reticulation, and ancillary utilities for farms, estates and communities.' },
          { name: 'Project management', text: 'Planning, supervision, bill-of-quantities preparation and quality assurance for civil works.' },
        ],
      },
    ],
    note: {
      title: 'Our approach',
      text: 'Every project is delivered with qualified professionals, clear scopes and budgets, adherence to applicable standards and safety requirements, and respect for the environment and host communities.',
    },
    enquiry: 'construction',
  },
];
