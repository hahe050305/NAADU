import { createClient } from '@supabase/supabase-js';
import * as Application from 'expo-application';
import { Platform } from 'react-native';

// 1. Connect to your Supabase Project
const SUPABASE_URL = 'https://mzmivovzfaepwlomwepw.supabase.co'; // <-- Replace with your real Supabase URL
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im16bWl2b3Z6ZmFlcHdsb213ZXB3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODMyMjUwNjgsImV4cCI6MjA5ODgwMTA2OH0.GC7SyXbrp7UmVsDFpEmxlsZrhAoAFPGA8JbkH_8yPCU'; // <-- Replace with your real Anon Key

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/**
 * FEATURE A: ZERO-LOGIN USER CONFIGURATION
 * Checks device hardware parameters to fetch or create a profile automatically.
 */
export const syncDeviceProfile = async (chosenUsername?: string) => {
  try {
    let uniqueId = 'dev-emulator-loop';

    if (Platform.OS === 'android') {
      // HIGHLIGHT: Changed to await Application.getAndroidId()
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

/**
 * FEATURE B: DYNAMIC OLI SPAWNING ENGINE (FOR EXPLORATION)
 * Scatters random magical points around your exact location so you don't have to hardcode coordinates.
 */
export const spawnOlisOnTheFly = async (lat: number, lng: number, count = 10) => {
  try {
    const auras = [
      { name: 'Kurinji Aura', emoji: '⛰️', rarity: 'legendary', desc: 'A rare energy vibrating with mountain majesty.' },
      { name: 'Marutham Aura', emoji: '🌿', rarity: 'common', desc: 'A lush, fertile presence felt along fields and pathways.' },
      { name: 'Neer Aura', emoji: '💧', rarity: 'common', desc: 'A fluid, cooling energy shifting with the breeze.' },
      { name: 'Agni Aura', emoji: '🔥', rarity: 'rare', desc: 'A crackling, warm friction charging the atmosphere.' }
    ];
    const designations = ['Spark', 'Vibration', 'Echo', 'Glow', 'Shadow', 'Mist', 'Nexus'];
    const bulkInserts = [];
    const r_earth = 6378137;

    for (let i = 0; i < count; i++) {
      // Create a random offset within 1.5 kilometers
      const dy = (Math.random() * 2 - 1) * 1500;
      const dx = (Math.random() * 2 - 1) * 1500;
      
      const targetLat = lat + (dy / r_earth) * (180 / Math.PI);
      const targetLng = lng + (dx / r_earth) * (180 / Math.PI) / Math.cos(lat * Math.PI / 180);
      
      const archetype = auras[Math.floor(Math.random() * auras.length)];
      const title = designations[Math.floor(Math.random() * designations.length)];

      bulkInserts.push({
        name: `${archetype.name.split(' ')[0]} ${title}`,
        aura_name: archetype.name,
        emoji: archetype.emoji,
        rarity: archetype.rarity,
        description: archetype.desc,
        location: `POINT(${targetLng} ${targetLat})` // Formatted for PostGIS database ingest
      });
    }

    const { data, error } = await supabase.from('olis').insert(bulkInserts).select();
    if (error) throw error;
    return data;
  } catch (err) {
    console.error('Dynamic seeding failed:', err);
    return [];
  }
};

/**
 * FEATURE C: LIVE GEOLOCATION SEARCH (RADAR SWEEP)
 * Searches your database using your location and returns all Olis within a 500m radius.
 */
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