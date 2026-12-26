import type { StoreInfo } from '../lib/types';

/** Made-up stores for the demo. They are placed in real Karachi areas so distance and sorting behave realistically. */
export const STORES: StoreInfo[] = [
  {
    id: 's1',
    name: 'Shifa Corner Pharmacy',
    area: 'Gulshan-e-Iqbal',
    address: 'Block 13-D, Gulshan-e-Iqbal, Karachi',
    lat: 24.918,
    lng: 67.0971,
    opens: 9,
    closes: 23,
    billPrefix: 'SC',
  },
  {
    id: 's2',
    name: 'Al-Noor Medical Store',
    area: 'Gulistan-e-Johar',
    address: 'Block 15, Gulistan-e-Johar, Karachi',
    lat: 24.9137,
    lng: 67.125,
    opens: 0,
    closes: 0,
    billPrefix: 'AN',
  },
  {
    id: 's3',
    name: 'City Care Pharmacy',
    area: 'Nazimabad',
    address: 'No. 4, Nazimabad, Karachi',
    lat: 24.91,
    lng: 67.031,
    opens: 8,
    closes: 24,
    billPrefix: 'CC',
  },
  {
    id: 's4',
    name: 'Saddar Dawakhana',
    area: 'Saddar',
    address: 'Near Empress Market, Saddar, Karachi',
    lat: 24.8607,
    lng: 67.03,
    opens: 10,
    closes: 22,
    billPrefix: 'SD',
  },
  {
    id: 's5',
    name: 'Sea View Medicos',
    area: 'Clifton',
    address: 'Block 5, Clifton, Karachi',
    lat: 24.8138,
    lng: 67.03,
    opens: 0,
    closes: 0,
    billPrefix: 'SV',
  },
];

export const store = (id: string) => STORES.find((s) => s.id === id) ?? STORES[0];

export const AREAS: Record<string, { lat: number; lng: number }> = {
  'Gulshan-e-Iqbal': { lat: 24.921, lng: 67.0914 },
  'Gulistan-e-Johar': { lat: 24.9146, lng: 67.1296 },
  Nazimabad: { lat: 24.9123, lng: 67.0336 },
  'North Nazimabad': { lat: 24.9421, lng: 67.0357 },
  'Federal B Area': { lat: 24.9317, lng: 67.0697 },
  PECHS: { lat: 24.8697, lng: 67.0607 },
  Saddar: { lat: 24.8567, lng: 67.0264 },
  Clifton: { lat: 24.8186, lng: 67.0299 },
  Korangi: { lat: 24.8411, lng: 67.1324 },
  Malir: { lat: 24.8934, lng: 67.1966 },
};
