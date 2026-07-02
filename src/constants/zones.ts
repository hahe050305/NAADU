// constants/zones.ts
// Hardcoded Madurai landmark zones — used as fallback when
// Google Places API hasn't responded yet, or user is offline.

export type RarityTier = 'common' | 'rare' | 'legendary';

export interface Zone {
  id:            string;
  name:          string;
  nameTamil?:    string;
  tamilName?:    string;
  emoji:         string;
  lat:           number;
  lng:           number;
  rarity:        RarityTier;
  description:   string;
  auraName:      string;
  radiusMeters?: number;
  whispers?:     string[];
  activeCount?:  number;
  isSurging?:    boolean;
}

export const MADURAI_ZONES: Zone[] = [
  {
    id: 'sundharam_park',
    name: 'Sundharam Park',
    tamilName: 'சுந்தரம் பார்க்',
    emoji: '🌳',
    lat: 9.9195,
    lng: 78.1212,
    radiusMeters: 200,
    rarity: 'common',
    auraName: 'Sundharam Aura',
    description: 'Evening walkers gather here daily. The air here carries calm.',
    whispers: [
      'Evening walks heal everything.',
      'Saw a kingfisher today.',
      'Best park in Madurai.',
    ],
  },
  {
    id: 'meenakshi_temple',
    name: 'Meenakshi Amman Temple',
    tamilName: 'மீனாட்சி அம்மன் கோவில்',
    emoji: '🛕',
    lat: 9.9195,
    lng: 78.1193,
    radiusMeters: 300,
    rarity: 'legendary',
    auraName: 'Divine Aura',
    description: 'Ancient energy radiates from the gopuram. Legendary aura — extremely rare.',
    whispers: [
      'Thousands of years of prayers in these stones.',
      'The tower glows at sunset.',
    ],
  },
  {
    id: 'vandiyur_teppakulam',
    name: 'Vandiyur Mariamman Teppakulam',
    tamilName: 'வண்டியூர் மரியம்மன் தெப்பக்குளம்',
    emoji: '🌊',
    lat: 9.9099,
    lng: 78.1281,
    radiusMeters: 250,
    rarity: 'rare',
    auraName: 'Water Aura',
    description: 'One of the largest temple tanks in India. Water energy flows here.',
    whispers: [
      'The tank reflects the whole sky.',
      'Early morning mist is magical here.',
    ],
  },
  {
    id: 'vishal_de_mall',
    name: 'Vishal De Mall',
    tamilName: 'விஷால் டி மால்',
    emoji: '🏬',
    lat: 9.9344,
    lng: 78.1198,
    radiusMeters: 150,
    rarity: 'rare',
    auraName: 'Urban Aura',
    description: 'The pulse of modern Madurai. Urban energy concentrated here.',
    whispers: [
      'Always buzzing on weekends.',
      'Great place to people-watch.',
    ],
  },
  {
    id: 'gandhi_museum',
    name: 'Gandhi Museum',
    tamilName: 'காந்தி அருங்காட்சியகம்',
    emoji: '🏛️',
    lat: 9.9281,
    lng: 78.1198,
    radiusMeters: 150,
    rarity: 'common',
    auraName: 'Scholar Aura',
    description: 'History lives in these walls. Knowledge aura rests quietly here.',
    whispers: [
      'History should never be forgotten.',
      'Peaceful and undervisited.',
    ],
  },
  {
    id: 'madurai_airport_road',
    name: 'Goripalayam',
    tamilName: 'கோரிபாளையம்',
    emoji: '🌆',
    lat: 9.9259,
    lng: 78.1097,
    radiusMeters: 200,
    rarity: 'common',
    auraName: 'Crossroads Aura',
    description: 'The city converges here. High foot-traffic, raw urban energy.',
    whispers: [],
  },
];

// Helper — get zone by id
export const getZone = (id: string): Zone | undefined =>
  MADURAI_ZONES.find(z => z.id === id);

// Haversine distance formula (returns metres)
export function getDistanceMetres(
  lat1: number, lng1: number,
  lat2: number, lng2: number
): number {
  const R = 6371000; // Earth radius in metres
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const haversineDistance = getDistanceMetres;

// Format distance for display
export function formatDistance(metres: number): string {
  if (metres < 1000) return `${Math.round(metres)}m`;
  return `${(metres / 1000).toFixed(1)}km`;
}

export const COLLECT_RADIUS_METRES = 200;

export function canCollect(
  userLat: number, userLng: number,
  zoneLat: number, zoneLng: number
): boolean {
  return getDistanceMetres(userLat, userLng, zoneLat, zoneLng) <= COLLECT_RADIUS_METRES;
}
