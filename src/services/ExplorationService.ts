import { createClient } from '@supabase/supabase-js';
import * as Application from 'expo-application';
import * as Location from 'expo-location'; 
import { Platform } from 'react-native';

const SUPABASE_URL = 'https://mzmivovzfaepwlomwepw.supabase.co'; 
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im16bWl2b3Z6ZmFlcHdsb213ZXB3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODMyMjUwNjgsImV4cCI6MjA5ODgwMTA2OH0.GC7SyXbrp7UmVsDFpEmxlsZrhAoAFPGA8JbkH_8yPCU'; 

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export const syncDeviceProfile = async (chosenUsername?: string) => {
  try {
    let uniqueId = 'dev-emulator-loop';
    if (Platform.OS === 'android') {
      uniqueId = await Application.getAndroidId(); 
    } else if (Platform.OS === 'ios') {
      const iosId = await Application.getIosIdForVendorAsync();
      uniqueId = iosId || 'ios-fallback';
    }

    const assignedName = chosenUsername || `Explorer_${Math.floor(1000 + Math.random() * 9000)}`;

    const { data, error } = await supabase
      .from('profiles')
      .upsert({ 
        device_id: uniqueId, 
        username: assignedName, 
        updated_at: new Date() 
      }, { onConflict: 'device_id' })
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (err) {
    console.error('Silent identity initialization failed:', err);
    return null;
  }
};

export const spawnOlisOnTheFly = async (lat: number, lng: number, count = 10) => {
  try {
    const auras = [
      { name: 'Kurinji', emoji: '⛰️', rarity: 'legendary', desc: 'A rare energy vibrating with mountain majesty.' },
      { name: 'Marutham', emoji: '🌿', rarity: 'common', desc: 'A lush, fertile presence felt along fields and pathways.' },
      { name: 'Neer', emoji: '💧', rarity: 'common', desc: 'A fluid, cooling energy shifting with the breeze.' },
      { name: 'Agni', emoji: '🔥', rarity: 'rare', desc: 'A crackling, warm friction charging the atmosphere.' }
    ];
    const designations = ['Spark', 'Vibration', 'Echo', 'Glow', 'Shadow', 'Mist', 'Nexus'];
    const bulkInserts = [];
    const r_earth = 6378137;

    let validSpawnsCount = 0;
    let attempts = 0;
    const maxAttempts = count * 3; 

    while (validSpawnsCount < count && attempts < maxAttempts) {
      attempts++;
      
      const dy = (Math.random() * 2 - 1) * 150; // 150 meters max radius
      const dx = (Math.random() * 2 - 1) * 150;
      
      const targetLat = lat + (dy / r_earth) * (180 / Math.PI);
      const targetLng = lng + (dx / r_earth) * (180 / Math.PI) / Math.cos(lat * Math.PI / 180);
      
      let realLocationName = '';
      let isValidSurface = false;

      try {
        const geoResponse = await Location.reverseGeocodeAsync({
          latitude: targetLat,
          longitude: targetLng
        });

        if (geoResponse && geoResponse.length > 0) {
          const place = geoResponse[0];
          
          if (place.street || place.name) {
            const parsedName = (place.street || place.name || '').toLowerCase();
            
            // Rejection filter for rivers/water bodies
            if (!parsedName.includes('river') && !parsedName.includes('vaigai')) {
              realLocationName = place.street || place.name || '';
              isValidSurface = true;
            }
          }
        }
      } catch (geoErr) {
        console.warn("Geocode coordinate scan timed out:", geoErr);
      }

      if (!isValidSurface) continue; 

      const archetype = auras[Math.floor(Math.random() * auras.length)];
      const title = designations[Math.floor(Math.random() * designations.length)];

      bulkInserts.push({
        name: `${realLocationName} ${archetype.name} ${title}`,
        aura_name: `${archetype.name} Aura`,
        emoji: archetype.emoji,
        rarity: archetype.rarity,
        description: archetype.desc,
        location: `POINT(${targetLng} ${targetLat})` 
      });

      validSpawnsCount++;
    }

    const { data, error } = await supabase.from('olis').insert(bulkInserts).select();
    if (error) throw error;
    return data;
  } catch (err) {
    console.error('Dynamic seeding failed:', err);
    return [];
  }
};

export const runProximityRadar = async (lat: number, lng: number, radiusInMeters = 500) => {
  try {
    const { data, error } = await supabase.rpc('get_nearby_olis', {
      user_lat: lat,
      user_long: lng,
      radius_meters: radiusInMeters
    });

    if (error) throw error;
    return data || [];
  } catch (err) {
    console.error('Radar sweep failed to fetch data:', err);
    return [];
  }
};