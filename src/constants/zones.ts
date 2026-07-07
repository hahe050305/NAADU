// constants/zones.ts
// Central landmark datasets — fallback when API hasn't responded or user is offline.

export type RarityTier = 'common' | 'rare' | 'legendary';

export interface Zone {
  id:             string;
  name:           string;
  tamilName?:     string;
  emoji:          string;
  lat:            number;
  lng:            number;
  rarity:         RarityTier;
  description:    string;
  auraName:       string;
  radiusMeters?:  number;
  whispers?:      string[];
  activeCount?:   number;
  isSurging?:     boolean;
}

export const MADURAI_ZONES: Zone[] = [
  {
    id: 'sundharam_park',
    name: 'Green Haven Sector',
    tamilName: 'பசுமை பூங்கா மண்டலம்',
    emoji: '🌳',
    lat: 9.9195,
    lng: 78.1212,
    radiusMeters: 200,
    rarity: 'common',
    auraName: 'Bio-Pulse Aura',
    description: 'A serene regional eco-pocket. The surrounding atmosphere carries a calm, refreshing energy pulse.',
    whispers: [
      'Fresh air heals everything.',
      'Hidden pathways conceal ancient frequencies.',
      'Best natural recharge point in the sector.',
    ],
  },
  {
    id: 'meenakshi_temple',
    name: 'Ancient Core Sanctum',
    tamilName: 'பண்டைய ஆற்றல் மையம்',
    emoji: '🛕',
    lat: 9.9195,
    lng: 78.1193,
    radiusMeters: 300,
    rarity: 'legendary',
    auraName: 'Cosmic Origin Aura',
    description: 'A towering historic epicenter radiating monumental structural waves. Legendary classification — extremely rare.',
    whispers: [
      'Thousands of years of footprints layered in these stone grids.',
      'The spire peaks glow brilliantly at sunset.',
    ],
  },
  {
    id: 'vandiyur_teppakulam',
    name: 'Neon Aqua Matrix',
    tamilName: 'நீர்நிலை மேட்ரிக்ஸ்',
    emoji: '🌊',
    lat: 9.9099,
    lng: 78.1281,
    radiusMeters: 250,
    rarity: 'rare',
    auraName: 'Hydro-Flow Aura',
    description: 'A massive historic basin layout. Fluid water energy streams and multi-directional frequencies converge here.',
    whispers: [
      'The basin surface mirrors the skyward grid perfect.',
      'Early morning atmospheric mist here is pure magic.',
    ],
  },
  {
    id: 'vishal_de_mall',
    name: 'Urban Nexus Hub',
    tamilName: 'நகர நெக்ஸஸ் மையம்',
    emoji: '🏬',
    lat: 9.9344,
    lng: 78.1198,
    radiusMeters: 150,
    rarity: 'rare',
    auraName: 'Cyber Kinetic Aura',
    description: 'The high-velocity pulse of a modern gathering zone. High density human kinetic energy concentrates here.',
    whispers: [
      'Always buzzing with heavy local traffic lines on weekends.',
      'Great sector to sit back and trace roaming player data paths.',
    ],
  },
  {
    id: 'gandhi_museum',
    name: 'Chronos Lore Vault',
    tamilName: 'வரலாற்று அறிவு பெட்டகம்',
    emoji: '🏛️',
    lat: 9.9281,
    lng: 78.1198,
    radiusMeters: 150,
    rarity: 'common',
    auraName: 'Scholar Codex Aura',
    description: 'A quiet repository keeping local cultural timelines. Deep archival knowledge lines rest quietly inside these gates.',
    whispers: [
      'Timeline history must be guarded and never forgotten.',
      'Peaceful, undisturbed, and excellent for localized scanning.',
    ],
  },
  {
    id: 'madurai_airport_road',
    name: 'Central Crossroads Ridge',
    tamilName: 'மத்திய சந்திப்பு பாதை',
    emoji: '🌆',
    lat: 9.9259,
    lng: 78.1097,
    radiusMeters: 200,
    rarity: 'common',
    auraName: 'Interstellar Transit Aura',
    description: 'A busy transit hub where the city sectors merge. High passenger density and raw moving city energy.',
    whispers: [
      'Transit channels are heavily loaded here.',
    ],
  },
];

export const ALL_ZONES: Zone[] = [...MADURAI_ZONES];

export const getZone = (id: string): Zone | undefined =>
  ALL_ZONES.find(z => z.id === id);

// ─────────────────────────────────────────────────────────────────
// 🌎 GEOLOCATION UTILITIES (Haversine & Formatter)
// ─────────────────────────────────────────────────────────────────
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

export function formatDistance(metres: number): string {
  if (metres < 1000) return `${Math.round(metres)}m`;
  return `${(metres / 1000).toFixed(1)}km`;
}

export const COLLECT_RADIUS_METRES = 80; // 🛠️ Snapped to 80m for public street access padding

export function canCollect(
  userLat: number, userLng: number,
  zoneLat: number, zoneLng: number
): boolean {
  return getDistanceMetres(userLat, userLng, zoneLat, zoneLng) <= COLLECT_RADIUS_METRES;
}

// ─────────────────────────────────────────────────────────────────
// 🔮 DYNAMIC BETA ADAPTER ENGINE (Adapts to Chennai, Bangalore, etc.)
// ─────────────────────────────────────────────────────────────────
/**
 * Spawns mock demo checkpoints adaptively clustered around the user's physical footprint.
 * Prevents empty maps when testers run the beta build outside of Madurai.
 */
export function generateAdaptiveDemoZones(userLat: number, userLng: number): Zone[] {
  // Check if the user is physically inside or immediately near Madurai
  const distanceToMaduraiCenter = getDistanceMetres(userLat, userLng, 9.9252, 78.1198);
  const IS_IN_MADURAI = distanceToMaduraiCenter <= 25000; // 25km radius check

  if (IS_IN_MADURAI) {
    return MADURAI_ZONES;
  }

  // 🌟 ADAPTER FALLBACK: If user is in Chennai, Bangalore, or Mumbai, 
  // we offset their actual location to generate nearby checkpoints on their map streets!
  return MADURAI_ZONES.map((zone, index) => {
    // Generate slight mathematical coordinate offsets (within 300 - 800 meters)
    // Using sine/cosine distributions ensures they always land scattered near the player
    const angle = (index * (360 / MADURAI_ZONES.length) * Math.PI) / 180;
    const radiusDegreeOffset = 0.004 + (index * 0.001); // Approx 400m to 900m spacing

    const localLat = userLat + Math.sin(angle) * radiusDegreeOffset;
    const localLng = userLng + Math.cos(angle) * radiusDegreeOffset;

    // Remove specific Madurai titles for out-of-city players to keep it realistic
    let genericName = zone.name;
    if (zone.id === 'meenakshi_temple') genericName = 'Ancient Core Sanctum';
    if (zone.id === 'sundharam_park') genericName = 'Vibrant Eco-Pocket Sector';
    if (zone.id === 'vandiyur_teppakulam') genericName = 'Neon Hydro Matrix';

    return {
      ...zone,
      name: `${genericName} #${100 + index}`,
      tamilName: undefined, // Cleared if out of Tamil Nadu zone boundaries
      lat: localLat,
      lng: localLng,
    };
  });
}