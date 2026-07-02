// hooks/useNearbyZones.ts
// The core data hook for the map screen.
// Combines: GPS position + Google Places API + Firebase live crowd data
// Returns zones sorted by distance, enriched with live activeCount + surge status.

import { useState, useEffect, useRef } from 'react';
import { MADURAI_ZONES, Zone, haversineDistance, formatDistance } from '../constants/zones';
import { fetchNearbyLandmarks, NearbyPlace } from '../services/placesApi';
import { subscribeToAllZones, ZoneDoc } from '../services/firebase';
import { UserLocation } from './useLocation';

export interface EnrichedZone extends Zone {
  distanceMetres: number;
  distanceLabel:  string;
  activeCount:    number;
  isSurging:      boolean;
  totalVisits:    number;
  energyPercent:  number; // 0–100 for UI bar
}

interface UseNearbyZonesReturn {
  zones:    EnrichedZone[];
  loading:  boolean;
  error:    string | null;
  refresh:  () => void;
}

const SURGE_THRESHOLD = 15; // players in zone = surge

function placeToZone(place: NearbyPlace): Zone {
  return {
    id: place.id,
    name: place.name,
    tamilName: place.name,
    emoji: place.emoji,
    lat: place.lat,
    lng: place.lng,
    radiusMeters: 200,
    rarity: place.rating && place.rating >= 4.6 ? 'rare' : 'common',
    auraName: `${place.name} Aura`,
    description: place.vicinity || 'A nearby place with local energy.',
    whispers: [],
  };
}

export function useNearbyZones(
  userLocation: UserLocation | null
): UseNearbyZonesReturn {
  const [baseZones, setBaseZones]     = useState<Zone[]>([]);
  const [liveData, setLiveData]       = useState<Record<string, ZoneDoc>>({});
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState<string | null>(null);
  const unsubRef                      = useRef<(() => void) | null>(null);

  // Step 1: Fetch nearby places from Google Places API
  async function fetchPlaces(lat: number, lng: number) {
    try {
      const places = await fetchNearbyLandmarks(lat, lng);
      setBaseZones(places.length > 0 ? places.map(placeToZone) : MADURAI_ZONES);
    } catch (e) {
      setError('Could not load nearby places.');
    } finally {
      setLoading(false);
    }
  }

  // Step 2: Subscribe to Firebase for live crowd data
  function subscribeFirebase() {
    if (unsubRef.current) unsubRef.current();
    unsubRef.current = subscribeToAllZones(data => {
      setLiveData(data);
    });
  }

  // Trigger on location change (re-fetch places if moved >500m)
  const lastFetchRef = useRef<UserLocation | null>(null);

  useEffect(() => {
    if (!userLocation) return;

    const moved =
      !lastFetchRef.current ||
      haversineDistance(
        lastFetchRef.current.lat,
        lastFetchRef.current.lng,
        userLocation.lat,
        userLocation.lng
      ) > 500;

    if (moved) {
      lastFetchRef.current = userLocation;
      fetchPlaces(userLocation.lat, userLocation.lng);
    }
  }, [userLocation]);

  // Subscribe to Firebase on mount
  useEffect(() => {
    subscribeFirebase();
    return () => { unsubRef.current?.(); };
  }, []);

  // Step 3: Merge base zones + live Firebase data + distances
  const zones: EnrichedZone[] = baseZones
    .map(zone => {
      const live      = liveData[zone.id];
      const distance  = userLocation
        ? haversineDistance(userLocation.lat, userLocation.lng, zone.lat, zone.lng)
        : 99999;
      const active    = live?.activeCount ?? 0;
      const surging   = live?.isSurging ?? active >= SURGE_THRESHOLD;
      const maxEnergy = Math.max(SURGE_THRESHOLD, active);
      const energy    = Math.min(100, Math.round((active / maxEnergy) * 100));

      return {
        ...zone,
        distanceMetres: distance,
        distanceLabel:  formatDistance(distance),
        activeCount:    active,
        isSurging:      surging,
        totalVisits:    live?.totalVisits ?? 0,
        energyPercent:  energy,
      };
    })
    .sort((a, b) => a.distanceMetres - b.distanceMetres);

  return {
    zones,
    loading,
    error,
    refresh: () => {
      if (userLocation) fetchPlaces(userLocation.lat, userLocation.lng);
    },
  };
}
