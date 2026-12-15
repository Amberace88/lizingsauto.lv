import type { Car } from './types';

// Ātrās kataloga kategorijas (?cat=...). Kategorija ar 0 auto netiek rādīta.
export type CarCategory = { id: string; label: string; short: string; match: (c: Car) => boolean };

const PASSENGER = new Set(['sedan', 'hatchback', 'wagon', 'coupe', 'convertible', 'minivan']);

export const CAR_CATEGORIES: CarCategory[] = [
  { id: 'vieglie', label: 'Vieglie auto', short: 'Vieglie', match: (c) => !c.body_type || PASSENGER.has(c.body_type) },
  { id: 'apvidus', label: 'Apvidus / SUV', short: 'Apvidus', match: (c) => c.body_type === 'suv' },
  { id: '4x4', label: 'Pilnpiedziņa 4x4', short: '4x4', match: (c) => c.drive === 'awd' },
  { id: 'busi', label: 'Busi un mikroautobusi', short: 'Busi', match: (c) => c.body_type === 'van' || (c.body_type === 'minivan' && (c.seats ?? 0) >= 7) },
  { id: 'gimenei', label: '7+ vietas ģimenei', short: '7+ vietas', match: (c) => (c.seats ?? 0) >= 7 },
  { id: 'elektro', label: 'Elektroauto', short: 'Elektro', match: (c) => c.fuel === 'electric' },
  { id: 'hibridi', label: 'Hibrīdi un plug-in', short: 'Hibrīdi', match: (c) => c.fuel === 'hybrid' || c.fuel === 'plugin_hybrid' },
  { id: 'universali', label: 'Universāli', short: 'Universāli', match: (c) => c.body_type === 'wagon' },
  { id: 'pikapi', label: 'Pikapi', short: 'Pikapi', match: (c) => c.body_type === 'pickup' },
  { id: 'ar-pvn', label: 'Ar PVN uzņēmumiem', short: 'Ar PVN', match: (c) => !!c.vat_included },
];

export const categoryById = (id?: string) => CAR_CATEGORIES.find((c) => c.id === id);
