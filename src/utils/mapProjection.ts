// GPS ↔ screen projection for the local map canvas (no tile provider).

export interface MapRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

export interface MapSize {
  width: number;
  height: number;
}

export interface MapPoint {
  x: number;
  y: number;
}

const METRES_PER_DEG_LAT = 111_320;

export function metresPerPixel(region: MapRegion, mapHeight: number): number {
  if (mapHeight <= 0) return 1;
  return (region.latitudeDelta * METRES_PER_DEG_LAT) / mapHeight;
}

export function projectLatLng(
  lat: number,
  lng: number,
  region: MapRegion,
  size: MapSize,
): MapPoint {
  if (size.width <= 0 || size.height <= 0) return { x: 0, y: 0 };

  // Aspect Ratio Correction: Ensures mapping proportions match instead of stretching geometry
  const containerAspectRatio = size.width / size.height;
  
  // Force the horizontal mapping engine to honor vertical map constraints symmetrically
  const adjustedLngDelta = region.latitudeDelta * containerAspectRatio;

  const x = ((lng - region.longitude) / adjustedLngDelta) * size.width + size.width / 2;
  const y = ((region.latitude - lat) / region.latitudeDelta) * size.height + size.height / 2;

  return { x, y };
}

export function regionFromPoints(
  points: Array<{ lat: number; lng: number }>,
  paddingFactor = 1.4,
): MapRegion {
  if (points.length === 0) {
    return {
      latitude: 9.9252,
      longitude: 78.1198,
      latitudeDelta: 0.006,
      longitudeDelta: 0.006,
    };
  }

  const lats = points.map(p => p.lat);
  const lngs = points.map(p => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);

  const latitudeDelta = Math.max((maxLat - minLat) * paddingFactor, 0.001);
  const longitudeDelta = Math.max((maxLng - minLng) * paddingFactor, 0.001);

  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta,
    longitudeDelta,
  };
}