// services/placesApi.ts
// OpenStreetMap Overpass API — completely free, no API key needed.
// Fetches real landmarks near user's GPS position.
// Same concept as Google Places but 100% free forever.

import { Zone, RarityTier } from '../constants/zones';
import { MADURAI_ZONES } from '../constants/zones';

// Overpass API endpoint — free public server
const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

// OSM tags we care about → emoji mapping
const TAG_EMOJI: Record<string, string> = {
  'tourism=attraction':    '📍',
  'tourism=museum':        '🏛️',
  'amenity=place_of_worship': '🛕',
  'leisure=park':          '🌳',
  'shop=mall':             '🏬',
  'amenity=theatre':       '🎭',
  'tourism=viewpoint':     '🌄',
  'historic=monument':     '🏰',
  'natural=water':         '🌊',
  'amenity=stadium':       '🏟️',
};

function emojiForTags(tags: Record<string, string>): string {
  for (const [key, val] of Object.entries(TAG_EMOJI)) {
    const [k, v] = key.split('=');
    if (tags[k] === v) return val;
  }
  if (tags.amenity === 'place_of_worship') return '🛕';
  if (tags.leisure === 'park')             return '🌳';
  if (tags.tourism)                        return '📍';
  return '✨';
}

function rarityForNode(tags: Record<string, string>): RarityTier {
  // Famous landmarks → legendary
  const famousNames = [
    'meenakshi', 'temple', 'palace', 'museum',
    'thirumalai', 'teppakulam', 'azhagar',
  ];
  const name = (tags.name ?? '').toLowerCase();
  if (famousNames.some(f => name.includes(f))) return 'legendary';
  if (tags.tourism === 'attraction')            return 'rare';
  return 'common';
}

export async function fetchNearbyLandmarks(
  lat: number,
  lng: number
): Promise<Zone[]> {
  // Overpass QL query — finds named tourist/leisure spots within 5km
  const query = `
    [out:json][timeout:25];
    (
      node["tourism"](around:5000,${lat},${lng});
      node["leisure"="park"](around:5000,${lat},${lng});
      node["historic"](around:5000,${lat},${lng});
      node["amenity"="place_of_worship"]["name"](around:5000,${lat},${lng});
    );
    out body 30;
  `;

  try {
    const response = await fetch(OVERPASS_URL, {
      method:  'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body:    `data=${encodeURIComponent(query)}`,
    });

    if (!response.ok) throw new Error('Overpass API error');

    const data = await response.json();
    const elements = data.elements as any[];

    if (!elements || elements.length === 0) {
      console.warn('[Places] No OSM results, using fallback zones');
      return MADURAI_ZONES;
    }

    const results: Zone[] = elements
      .filter(el => el.tags?.name) // only named places
      .map(el => ({
      id:          `osm-${el.id}`,
      name:        el.tags.name,
      nameTamil:   el.tags['name:ta'] ?? undefined,
      emoji:       emojiForTags(el.tags),
      lat:         el.lat,
      lng:         el.lon,
      rarity:      rarityForNode(el.tags),
      description: el.tags['description'] ?? el.tags['tourism'] ?? 'Local landmark',
      auraName:    `${el.tags.name.split(' ')[0]} Aura`,
}));

    // Merge with hardcoded zones — hardcoded ones take priority
    const hardcodedIds = new Set(MADURAI_ZONES.map(z => z.name.toLowerCase()));
    const osmOnly = results.filter(
      r => !hardcodedIds.has(r.name.toLowerCase())
    );

    return [...MADURAI_ZONES, ...osmOnly].slice(0, 20); // max 20 zones

  } catch (e) {
    console.warn('[Places] Overpass failed, using fallback:', e);
    return MADURAI_ZONES;
  }
}