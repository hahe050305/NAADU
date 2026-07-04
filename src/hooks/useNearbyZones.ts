// hooks/useNearbyZones.ts
import { useState, useEffect } from 'react';
import { getDistanceMetres, formatDistance, MADURAI_ZONES, RarityTier } from '../constants/zones';

export interface EnrichedZone {
  id: string;
  name: string;
  lat: number;
  lng: number;
  emoji: string;
  rarity: RarityTier; // FIX: Syncs perfectly with 'common' | 'rare' | 'legendary' types
  isSurging: boolean;
  distanceMetres: number;
  distanceLabel: string;
  description: string;
}

// Procedural generator to guarantee local spots anywhere in the world during network failures
function generateProceduralZones(userLat: number, userLng: number): EnrichedZone[] {
  const localTemplates = [
    { name: 'Local Exploration Hub', emoji: '📍', description: 'A high-energy point of interest discovered near your location.' },
    { name: 'Community Rest Zone', emoji: '🌳', description: 'A green lung or open space nearby perfect for a quick walk.' },
    { name: 'Activity Hotspot', emoji: '⚡', description: 'A bustling neighborhood intersection pulsing with local activity.' },
    { name: 'Secret Landmark', emoji: '🏛️', description: 'A hidden geometric anchor point right in your neighborhood.' },
  ];

  return localTemplates.map((template, idx) => {
    const latOffset = (Math.random() - 0.5) * 0.005;
    const lngOffset = (Math.random() - 0.5) * 0.005;
    
    return {
      id: `procedural-${idx}-${Math.floor(userLat * 100)}`,
      name: template.name,
      lat: userLat + latOffset,
      lng: userLng + lngOffset,
      emoji: template.emoji,
      rarity: idx === 3 ? 'legendary' : idx === 2 ? 'rare' : 'common', // FIX: Lowercase matching constants/zones
      isSurging: idx === 2,
      distanceMetres: 0, 
      distanceLabel: 'Calculating...',
      description: template.description,
    };
  });
}

export function useNearbyZones(userLocation: { lat: number; lng: number } | null) {
  const [zones, setZones] = useState<EnrichedZone[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userLocation) return;

    const currentLoc = userLocation;

    async function fetchZones() {
      setLoading(true);
      try {
        // ENRICHED OVERPASS QUERY: Fetches Parks, Monuments, Shrines, Temples, Libraries, Malls & Junctions
        const query = `[out:json][timeout:15];
          (
            node["leisure"~"park|playground"](around:1500, ${currentLoc.lat}, ${currentLoc.lng});
            node["historic"~"monument|ruins"](around:1500, ${currentLoc.lat}, ${currentLoc.lng});
            node["tourism"~"attraction|viewpoint"](around:1500, ${currentLoc.lat}, ${currentLoc.lng});
            node["amenity"~"library|place_of_worship|arts_centre"](around:1500, ${currentLoc.lat}, ${currentLoc.lng});
            node["shop"~"mall|supermarket"](around:1500, ${currentLoc.lat}, ${currentLoc.lng});
            node["highway"~"junction"](around:1500, ${currentLoc.lat}, ${currentLoc.lng});
          );
          out body 12;`;

        const response = await fetch(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`);
        const data = await response.json();

        if (data && data.elements && data.elements.length > 0) {
          const parsed = data.elements.map((el: any) => {
            let spotEmoji = '✨';
            let categoryName = 'Point of Interest';
            
            if (el.tags.leisure) {
              spotEmoji = '🌳';
              categoryName = 'Public Park / Open Space';
            } else if (el.tags.amenity === 'place_of_worship') {
              spotEmoji = '🛕';
              categoryName = 'Religious Shrine / Temple';
            } else if (el.tags.amenity === 'library') {
              spotEmoji = '📚';
              categoryName = 'Public Library / Knowledge Hub';
            } else if (el.tags.shop || el.tags.amenity === 'marketplace') {
              spotEmoji = '🛍️';
              categoryName = 'Commercial Center / Mall';
            } else if (el.tags.highway === 'junction') {
              spotEmoji = '🚦';
              categoryName = 'Activity Junction Crossroad';
            } else if (el.tags.historic || el.tags.tourism) {
              spotEmoji = '🏛️';
              categoryName = 'Historical Landmark / Viewpoint';
            }

            const name = el.tags.name || `Nearby ${categoryName}`;
            const randVal = Math.random();
            const zoneRarity: RarityTier = randVal > 0.85 ? 'legendary' : randVal > 0.6 ? 'rare' : 'common'; // FIX: Match local type blueprints
            
            return {
              id: String(el.id),
              name: name,
              lat: el.lat,
              lng: el.lon,
              emoji: spotEmoji,
              rarity: zoneRarity,
              isSurging: Math.random() > 0.9,
              distanceMetres: 0,
              distanceLabel: '',
              description: `Verified real-world ${categoryName.toLowerCase()} localized via GPS coordinates.`,
            };
          });
          
          setZones(enrichDistances(parsed, currentLoc));
        } else {
          setZones(enrichDistances(generateProceduralZones(currentLoc.lat, currentLoc.lng), currentLoc));
        }
      } catch (error) {
        console.log("Overpass failed, generating local procedural landmarks.");
        setZones(enrichDistances(generateProceduralZones(currentLoc.lat, currentLoc.lng), currentLoc));
      } finally {
        setLoading(false);
      }
    }

    fetchZones();
  }, [userLocation?.lat, userLocation?.lng]);

  return { zones, loading };
}

// FIX: Leverages centralized math definitions from constants/zones for uniform accuracy
function enrichDistances(list: EnrichedZone[], user: { lat: number; lng: number }): EnrichedZone[] {
  return list.map(z => {
    const dist = getDistanceMetres(user.lat, user.lng, z.lat, z.lng);
    return {
      ...z,
      distanceMetres: dist,
      distanceLabel: `${formatDistance(dist)} away`,
    };
  });
}