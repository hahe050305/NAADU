// src/utils/auraRouter.ts

export interface MapCoordinate {
  latitude: number;
  longitude: number;
}

/**
 * Fetches real-world street walking coordinates between the player and an Oli node.
 */
export async function fetchAuraTrail(
  startLat: number,
  startLng: number,
  endLat: number,
  endLng: number
): Promise<MapCoordinate[] | null> {
  try {
    // Using OSRM's public routing service optimized for foot traffic
    const url = `https://router.project-osrm.org/route/v1/foot/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`;
    
    const response = await fetch(url);
    if (!response.ok) return null;

    const data = await response.json();
    
    if (data.code === 'Ok' && data.routes.length > 0) {
      // GeoJSON returns coordinates as [lng, lat], we map them to react-native-maps format
      return data.routes[0].geometry.coordinates.map((coord: [number, number]) => ({
        latitude: coord[1],
        longitude: coord[0],
      }));
    }
    return null;
  } catch (error) {
    console.warn("Failed to capture local street path routing topology:", error);
    return null;
  }
}