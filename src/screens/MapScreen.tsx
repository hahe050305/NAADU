// screens/MapScreen.tsx
import React, { useState, useEffect, useCallback, useRef, useMemo} from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  Dimensions, ActivityIndicator, Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { WebView } from 'react-native-webview';

import { useLocation } from '../hooks/useLocation';
import { useNearbyZones } from '../hooks/useNearbyZones';
import { useExploration } from '../hooks/useExploration';
import { useStreak } from '../hooks/useStreak';
import { canCollect, COLLECT_RADIUS_METRES, RarityTier } from '../constants/zones';
import { Colors, FontSize, Spacing, Radius } from '../constants/theme';
import { EnrichedZone } from '../hooks/useNearbyZones';
import ZoneSheet from '../components/ZoneSheet';
import { SurgeModal } from '../components/SurgeModal';
import ExploreButton from '../components/ExploreButton';
import OliClaimedScreen from '../components/OliClaimedScreen';
import { fetchAuraTrail } from '../utils/auraRouter'; 
import { ProgressPayload } from '../components/ZoneSheet';
import { syncDeviceProfile } from '../services/ExplorationService'; 
import { supabase } from '../services/ExplorationService';
import { Modal, Animated, Linking, Platform } from 'react-native';
import { useOli } from './OliContext';
import { Rarity } from '../constants/theme';
import { generateAdaptiveDemoZones } from '../constants/zones'; // Adjust path if needed
// Keep your Expo imports below it...
// Explicitly import the namespace modules from expo libraries
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import * as SQLite from 'expo-sqlite';

const { height: SH } = Dimensions.get('window');
const MAP_HEIGHT = SH * 0.45;
const localDb = SQLite.openDatabaseSync('oli_offline_grid.db');

// Haversine formula backup helper if the database rpc returns 0 meters falsely
function computeFallbackDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  // 1. Defend against undefined/null inputs from raw GPS stream ticks
  if (lat1 === undefined || lon1 === undefined || lat2 === undefined || lon2 === undefined) {
    return Infinity; 
  }

  // 2. Short-circuit if coordinates match perfectly to save CPU execution cycles
  if (lat1 === lat2 && lon1 === lon2) {
    return 0;
  }

  const R = 6371000; // Earth's radius in meters
  
  // Convert degrees to radians directly
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;
  
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
  // 3. Floating-point precision guard for Math.sqrt(a) boundary anomalies
  const safeA = Math.max(0, Math.min(1, a));
  const c = 2 * Math.atan2(Math.sqrt(safeA), Math.sqrt(1 - safeA));
  
  return Math.round(R * c);
}

const FILTER_OPTIONS = [
  { id: 'ALL', label: '🌐 All Auras', rangeText: 'Global View' },
  { id: 'V_NEARBY', label: '⚡ Ultra Close', rangeText: '≤ 150m' },
  { id: 'NEARBY', label: '👟 Walking', rangeText: '150m - 500m' },
  { id: 'FAR', label: '🚴 Neighborhood', rangeText: '500m - 1.5km' },
  { id: 'EXTREME', label: '🔭 Horizon', rangeText: '> 1.5km' },
];



export default function MapScreen({
  playerName =  'Explorer',
  onZoneVisited,
}: {
  playerName?: string;
  onZoneVisited?: (zoneId: string) => void;
}) {
  const { location } = useLocation();
  const { zones: mockZones, loading: mockLoading } = useNearbyZones(location);
  const exploration = useExploration();
  const { claimAura, collectedZoneIds } = useOli();
  
  const { currentStreak, recordVisit } = useStreak();
  const [isDemoMode, setIsDemoMode] = useState(true);

  // Active state repositories for live database targets
  const [dbZones, setDbZones] = useState<EnrichedZone[]>([]);
  const [dbLoading, setDbLoading] = useState(false);
  const [lastScanCoords, setLastScanCoords] = useState<{lat: number, lng: number} | null>(null);

  const [selectedZone, setSelectedZone] = useState<EnrichedZone | null>(null);
  const [surgingZone, setSurgingZone] = useState<EnrichedZone | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [surgeOpen, setSurgeOpen] = useState(false);
  const [oliVisible, setOliVisible] = useState(false);
  const [isAttuning, setIsAttuning] = useState(false); // State tracker for persistent path HUD overlay
  
  const webViewRef = useRef<WebView>(null);
  const [demoSteps, setDemoSteps] = useState(0);
  const [activeRange, setActiveRange] = useState<'ALL' | 'V_NEARBY' | 'NEARBY' | 'FAR' | 'EXTREME'>('ALL');

  // Unified controller switches sources instantly between mock simulation and real PostGIS locations
  // const zones = isDemoMode ? mockZones : dbZones;
  const loading = isDemoMode ? false : dbLoading;
  
  // 🎆 Kicks off our subtle zero-touch native animation overlay state
  const [showNativePulse, setShowNativePulse] = useState(false);
  
  // 🔒 COOLDOWN LATCH STATE: Eradicates flash refresh cycles during active claim sequences
  const [isProcessingClaim, setIsProcessingClaim] = useState(false);
  const [justCollectedZone, setJustCollectedZone] = useState<any>(null);

  const ANIMATION_DURATION = 700; 

  // ==========================================
  // 🛡️ SEGREGATED MODE SYSTEM PROGRESS TRACKERS
  // ==========================================
  const [demoAbsorbedCount, setDemoAbsorbedCount] = useState(0);
  const DEMO_TOTAL_STEPS = 5;

  const realWorldAbsorbedCount = useMemo(() => {
    return Array.isArray(collectedZoneIds) ? collectedZoneIds.length : 0;
  }, [collectedZoneIds]);

  // ==========================================
  // 🎆 SUBTLE NATIVE PULSE OVERLAY COMPONENT
  // ==========================================
  const SubtleNativePulse = ({ onComplete }: { onComplete: () => void }) => {
    const animatedValue = useRef(new Animated.Value(0)).current;

    useEffect(() => {
      Animated.parallel([
        Animated.timing(animatedValue, {
          toValue: 1,
          duration: ANIMATION_DURATION,
          useNativeDriver: true,
        }),
      ]).start(() => {
        onComplete(); // Safely unmounts element when animation terminates
      });
    }, []);

    const scale = animatedValue.interpolate({
      inputRange: [0, 1],
      outputRange: [0.5, 1.4], // Grows slightly outward from the center
    });

    const opacity = animatedValue.interpolate({
      inputRange: [0, 0.15, 0.8, 1],
      outputRange: [0, 0.5, 0.2, 0], // Smooth, lightweight fade curve
    });

    return (
      <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
        <Animated.View
          style={[
            {
              position: 'absolute',
              top: '50%',
              left: '50%',
              width: 140,
              height: 140,
              marginLeft: -70,
              marginTop: -70,
              borderRadius: 70,
              borderWidth: 1.5,
              borderColor: '#FFD700',
              backgroundColor: 'rgba(255, 215, 0, 0.12)',
              transform: [{ scale }],
              opacity,
            }
          ]}
        />
      </View>
    );
  };
  
  const zones = useMemo(() => {
    // Determine our raw data source safely
    const rawSource = (isDemoMode && location?.lat && location?.lng)
      ? generateAdaptiveDemoZones(location.lat, location.lng)
      : (dbZones || []);

    if (!Array.isArray(rawSource) || rawSource.length === 0) {
      return [];
    }

    // 🛰️ Explicit return mapping to satisfy the strict EnrichedZone interface architecture
    return rawSource.map((rawZone, index): EnrichedZone => {
      const z = rawZone as any;

      // Emergency placeholder fallback if an item array boundary evaluation yields null blocks
      if (!z) {
        return {
          id: `emergency_fallback_${index}`,
          name: `Aura Checkpoint ${index + 1}`,
          lat: location?.lat || 0,
          lng: location?.lng || 0,
          emoji: '✨',
          rarity: 'common' as RarityTier,
          description: 'Synchronizing local positioning data stream.',
          isSurging: false,
          distanceMetres: 100,
          distanceLabel: 'Scanning...'
        };
      }

      // Standardize IDs across mock strings, numbers, and raw database schema variations safely
      let safeId = `demo_zone_${index}`;
      if (z.id !== undefined && z.id !== null) {
        safeId = z.id.toString();
      } else if (z.zone_id !== undefined && z.zone_id !== null) {
        safeId = z.zone_id.toString(); 
      }

      // Stratify distances cleanly to fully satisfy each filter group range on your HUD
      let baseDistance = 100;
      if (index % 4 === 1) baseDistance = 350;        // 'NEARBY'
      else if (index % 4 === 2) baseDistance = 850;   // 'FAR'
      else if (index % 4 === 3) baseDistance = 1800;  // 'EXTREME'

      const fakeDistance = isDemoMode 
        ? Math.max(0, baseDistance - (demoSteps * 40)) 
        : (z.distanceMetres || 0);

      return {
        id: safeId,
        name: z.name || z.zone_name || `Aura Point ${index + 1}`,
        lat: Number(z.lat || z.latitude || 0),
        lng: Number(z.lng || z.longitude || 0),
        emoji: z.emoji || '✨',
        rarity: (z.rarity || 'common') as RarityTier,
        description: z.description || 'Secure active grid checkpoint mapping signal routes.',
        isSurging: z.rarity === 'legendary' || !!z.isSurging,
        distanceMetres: fakeDistance,
        distanceLabel: fakeDistance === 0 ? "Ready to Claim!" : `${fakeDistance}m away`
      };
    });
    // 🎯 STABILIZED DEPENDENCIES: Stripped real-time location tracking coordinates to stop UI loop shifting
  }, [isDemoMode, demoSteps, dbZones]);

  const filteredZones = useMemo(() => {
    const primaryFilter = zones.filter(zone => {
      if (activeRange === 'ALL') return true;
      if (activeRange === 'V_NEARBY') return zone.distanceMetres <= 150;
      if (activeRange === 'NEARBY') return zone.distanceMetres > 150 && zone.distanceMetres <= 500;
      if (activeRange === 'FAR') return zone.distanceMetres > 500 && zone.distanceMetres <= 1500;
      if (activeRange === 'EXTREME') return zone.distanceMetres > 1500;
      return true;
    });

    // 🛡️ ANTI-TOY-MODEL SAFEGUARD: If a specific range is dry, auto-populate with the baseline zones
    if (primaryFilter.length === 0 && zones.length > 0) {
      console.log(`⚠️ Map Range '${activeRange}' returned empty. Injecting baseline coordinates.`);
      return zones.slice(0, 3); // Always show at least the top 3 closest items
    }

    return primaryFilter;
  }, [zones, activeRange]);

  // ==========================================
  // 🗂️ SAFE SORTING & TARGET SELECTION
  // ==========================================
  const sortedZones = useMemo(() => {
    if (!filteredZones || filteredZones.length === 0) return [];
    
    return [...filteredZones].sort((a, b) => {
      const aSurge = a?.isSurging ? 1 : 0;
      const bSurge = b?.isSurging ? 1 : 0;
      if (aSurge !== bSurge) return bSurge - aSurge;
      
      return (a?.distanceMetres || 0) - (b?.distanceMetres || 0);
    });
  }, [filteredZones]);

  const unvisitedRealZones = useMemo(() => {
    // 🛡️ Explicit matching guard avoids logical inversion where everything is marked collected
    const safeCollectedIds = (collectedZoneIds || []).map(id => id?.toString().trim());
    return sortedZones.filter(z => z?.id && !safeCollectedIds.includes(z.id.toString().trim()));
  }, [sortedZones, collectedZoneIds]);

  // Fallback to a completely safe mock object if no zones are loaded yet
  const closestTarget = unvisitedRealZones[0] || sortedZones[0] || {
    id: 'fallback_idle',
    name: 'Scanning...',
    lat: location?.lat || 0,
    lng: location?.lng || 0,
    distanceMetres: 9999
  }; 

  // 🛡️ CRASH GUARD: Safe optional chaining on coordinate checking
  const isTargetInRange = !!(
    location?.lat && 
    location?.lng && 
    closestTarget?.lat && 
    closestTarget?.lng && 
    canCollect(location.lat, location.lng, closestTarget.lat, closestTarget.lng)
  );

  useEffect(() => {
    try {
      // ⚡ Include street_name directly inside the table creation script
      localDb.execSync(`
        CREATE TABLE IF NOT EXISTS local_checkpoints (
          id TEXT PRIMARY KEY,
          name TEXT,
          rarity TEXT,
          emoji TEXT,
          description TEXT,
          latitude REAL,
          longitude REAL,
          street_name TEXT
        );
      `);
      
      console.log("⚓ Local SQLite storage framework safely anchored.");
    } catch (dbInitErr) {
      console.error("🚨 Failed to initialize local hardware storage:", dbInitErr);
    }
  }, []);

  const syncNearbyGeofences = async (listOfOlis: any[]) => {
    try {
      if (Platform.OS === 'android' && __DEV__ && !process.env.EXPO_PUBLIC_DEV_BUILD) {
        const isRegistered = await TaskManager.isTaskRegisteredAsync('BACKGROUND_OLI_RADAR').catch(() => false);
        if (!isRegistered) {
          console.log("⚠️ Android background tracking skipped: TaskManager not fully linked.");
          return;
        }
      }

      const { status } = await Location.requestBackgroundPermissionsAsync();
      if (status !== 'granted') return;

      try {
        const isRunning = await TaskManager.isTaskRegisteredAsync('BACKGROUND_OLI_RADAR');
        if (isRunning) {
          await Location.stopGeofencingAsync('BACKGROUND_OLI_RADAR');
        }
      } catch (taskErr: any) { 
        console.log("⚠️ Handled native task bypass wrapper safely:", taskErr.message || taskErr);
      }

      if (!listOfOlis || !Array.isArray(listOfOlis) || listOfOlis.length === 0) return;

      // 🛡️ CRASH GUARD: Filter out any null/undefined elements before sorting
      const cleanOlis = listOfOlis.filter(oli => oli && (oli.id !== undefined || oli.zone_id !== undefined));

      const optimizedList = [...cleanOlis]
        .sort((a, b) => (b.rarity === 'legendary' ? 2 : 1) - (a.rarity === 'legendary' ? 2 : 1))
        .slice(0, 2);

      const activeTrackingZones = optimizedList.map((oli, index) => {
        const locString = oli.location || '';
        const cleanedCoords = locString.replace('POINT(', '').replace(')', '').split(' ');
        
        const longitude = cleanedCoords[0] ? parseFloat(cleanedCoords[0]) : (oli.lng || oli.longitude);
        const latitude = cleanedCoords[1] ? parseFloat(cleanedCoords[1]) : (oli.lat || oli.latitude);

        // 🛡️ CRASH GUARD: Defensive ID extraction
        const safeGeofenceId = oli.id ? oli.id.toString() : (oli.zone_id ? oli.zone_id.toString() : `geofence_${index}`);

        return {
          identifier: safeGeofenceId,
          latitude: latitude || 0,
          longitude: longitude || 0,
          radius: 150,
          notifyOnEntry: true,
          notifyOnExit: false,
        };
      });

      await Location.startGeofencingAsync('BACKGROUND_OLI_RADAR', activeTrackingZones);
      console.log(`📡 Native hardware geofencing registered for ${activeTrackingZones.length} targets.`);
    } catch (err: any) { 
      console.log("🚨 Geofence layout assignment bypassed safely:", err.message || err);
    }
  };

  // 🎆 Passes an event message to your Leaflet Webview to fire the map visual burst
  const triggerParticleBurst = () => {
    if (webViewRef.current) {
      webViewRef.current.postMessage(JSON.stringify({
        type: 'CLAIM_PULSE',
        lat: location?.lat,
        lng: location?.lng
      }));
    }
  };

  // 🔄 Resets your engine state back to scanning mode
  const resetExplorationStateToScanning = () => {
    if (exploration && typeof (exploration as any).setState === 'function') {
      (exploration as any).setState('seeking');
    }
  };

  const handleRealZoneCollected = useCallback((zoneId: string) => {
    onZoneVisited?.(zoneId);
    recordVisit();
  }, [onZoneVisited, recordVisit]);

  // =================================================================
  // 🔄 RE-SYNCHRONIZED LIFECYCLE EFFECT HOOK BLOCKS (SEGREGATED)
  // =================================================================
  useEffect(() => {
  // 🛡️ LATCH VERIFICATION: Prevents multi-execution cycles over active frames
  if (exploration.state === 'claimed' && !isProcessingClaim) {
    console.log(`🎉 Secure claim sequence initiated. Mode: ${isDemoMode ? 'DEMO' : 'PRODUCTION'}`);
    setIsProcessingClaim(true); // Lock thread to prevent dual fires
    
    setOliVisible(true);
    setShowNativePulse(true); 
    triggerParticleBurst(); 
    
    if (isDemoMode) {
      // Increment ONLY the local home simulation trackers
      setDemoAbsorbedCount(prev => Math.min(prev + 1, DEMO_TOTAL_STEPS));
      setDemoSteps(prev => prev + 1);
      
      // Release latch for demo walks so subsequent steps can be claimed
      setIsProcessingClaim(false);
    } else {
      // Real-World Mode: Execute standard remote database storage operations
      if (closestTarget && closestTarget.id && closestTarget.id !== 'fallback_idle' && !closestTarget.id.startsWith('emergency_fallback_')) {
        try {
          const targetObj = closestTarget as any;
          const cleanIdString = targetObj.id ? targetObj.id.toString().trim() : '';
          
          if (cleanIdString) {
            // 🌟 STEP 2 INTEGRATION: Lock the exact dynamic place data into state for your modal layout!
            setJustCollectedZone(targetObj);

            // Fortified context update: Send the full object safely down the line
            claimAura(targetObj);
            
            // Trigger native persistence or map updates
            handleRealZoneCollected(cleanIdString);
          }
        } catch (handlerError: any) {
          console.log("⚠️ State collection handler bypassed a structural mismatch:", handlerError.message || handlerError);
        }
      } else {
        console.log("ℹ️ Animation displayed via mock target tracking anchor. Context collection state update skipped.");
        setIsProcessingClaim(false); // Release structural lock for safety
      }
    }

    // Extends the view window comfortably before cooling down the thread locks
    const animationTimer = setTimeout(() => {
      resetExplorationStateToScanning(); 
      setOliVisible(false);
      setIsProcessingClaim(false); // Open thread
    }, 2500); 

    return () => clearTimeout(animationTimer);
  }
}, [exploration.state, isDemoMode, closestTarget, claimAura, handleRealZoneCollected, isProcessingClaim]);

  // Prevent initial surge notifications from stacking on top of an active claim event
useEffect(() => {
  // 🛡️ Guard 1: Yield thread if screen layout is currently open or processing locks are active
  if (oliVisible || isProcessingClaim) return; 

  // 🛡️ Guard 2: Prevent initial boot triggers if your zone arrays are empty or still hydration checking
  if (!zones || zones.length === 0) return;

  const surging = zones.find(z => z && z.isSurging);
  
  if (surging && !surgingZone) {
    const surgingIdStr = surging.id ? surging.id.toString().trim() : '';
    
    // Safety verification: Ensure id string exists to prevent accidental blank/fallback matches
    if (!surgingIdStr || surgingIdStr === 'fallback_idle') return;

    // Check against context collection tracking arrays
    if (collectedZoneIds && collectedZoneIds.includes(surgingIdStr)) {
      console.log(`ℹ️ Surging check bypassed: Zone ${surgingIdStr} already registered as collected.`);
      return;
    }

    setSurgingZone(surging);
    setSurgeOpen(true);
  }
}, [zones, oliVisible, isProcessingClaim, collectedZoneIds, surgingZone]);

  // Synchronizes your layout state directly with the inner rendering engine of the Leaflet layer
  useEffect(() => {
    if (location && webViewRef.current && Array.isArray(zones)) {
      
      // 🛡️ CRASH & IDENTIFIER MATCHING GUARD
      const safeCollectedIds = (collectedZoneIds || []).map(id => id?.toString().trim());
      
      const safeLeafletZones = zones
        .filter(z => z && z.id)
        .map(z => {
          const safeIdString = z.id.toString().trim();
          
          return {
            id: safeIdString,
            lat: z.lat,
            lng: z.lng,
            emoji: z.emoji || '✨',
            isCollected: safeCollectedIds.includes(safeIdString), // Precision comparison matching
            rarity: z.rarity || 'common'
          };
        });

      const dataPayload = {
        type: 'UPDATE_STATE',
        lat: location.lat,
        lng: location.lng,
        zones: safeLeafletZones,
        floatingOli: isDemoMode ? exploration.floatingOli : null
      };
      
      webViewRef.current.postMessage(JSON.stringify(dataPayload));
    }
  }, [location?.lat, location?.lng, zones, exploration.floatingOli, isDemoMode, exploration.isBetaDone, collectedZoneIds]);

  // Isolated Background Service Hook for Zero-Login Registry Synchronization
  useEffect(() => {
    const runSilentRegistry = async () => {
      try {
        console.log("🔗 Initializing backend connection...");
        const profile = await syncDeviceProfile();
        if (profile) {
          console.log(`✅ Success! Logged in as: ${profile.username}`);
        }
      } catch (err) {
        console.error("Silent registry initiation hook errored out:", err);
      }
    };
    
    runSilentRegistry();
  }, []);

  // =================================================================
  // 🔄 PRODUCTION SYNC ENGINE - SUPABASE TO LOCAL SQLITE CACHE
  // =================================================================
  useEffect(() => {
  const syncSupabaseToLocalSQLite = async () => {
    if (isDemoMode || !location?.lat || !location?.lng) return;

    try {
      const { data: remoteOlis, error: remoteError } = await supabase.rpc('get_nearby_olis_v2', {
        user_lat: location.lat,
        user_lng: location.lng,
        radius_meters: 6000.0 
      });

      if (remoteError || !remoteOlis || !Array.isArray(remoteOlis)) return;

      if (remoteOlis.length > 0) {
        localDb.execSync(`DELETE FROM local_checkpoints`);

        for (const oli of remoteOlis) {
          if (!oli) continue;
          
          // Absolute fail-safe key picking
          const extractId = oli.id || oli.zone_id || oli.uid;
          if (!extractId) continue; 

          localDb.runSync(
            `INSERT OR REPLACE INTO local_checkpoints 
              (id, name, rarity, emoji, description, latitude, longitude, street_name) 
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              String(extractId),
              oli.name || 'Unknown Oli Point',
              oli.rarity || 'common',
              oli.emoji || '✨',
              oli.description || '',
              Number(oli.latitude || oli.lat || 0),
              Number(oli.longitude || oli.lng || 0),
              oli.street_name || null
            ]
          );
        }
      }
    } catch (syncErr) {
      console.error("🚨 Production synchronization layer crashed:", syncErr);
    }
  };

  syncSupabaseToLocalSQLite();
}, [location?.lat, location?.lng, isDemoMode]);

  // =================================================================
  // 🛰️ LOCALIZED RADAR ENGINE WITH OFFLINE STREET PARSING
  // =================================================================
  // =================================================================
// 🛰️ LOCALIZED RADAR ENGINE WITH OFFLINE STREET PARSING
// =================================================================
useEffect(() => {
  const scanLocalPerimeter = async () => {
    if (!location?.lat || !location?.lng) return;

    if (lastScanCoords) {
      const distanceMoved = computeFallbackDistance(
        lastScanCoords.lat, lastScanCoords.lng,
        location.lat, location.lng
      );
      if (distanceMoved < 15) return; 
    }

    setDbLoading(true);
    setLastScanCoords({ lat: location.lat, lng: location.lng });

    try {
      const latBound = 1500 / 111000; 
      const lngBound = 1500 / (111000 * Math.cos(location.lat * Math.PI / 180));

      const minLat = location.lat - latBound;
      const maxLat = location.lat + latBound;
      const minLng = location.lng - lngBound;
      const maxLng = location.lng + lngBound;

      const results: any[] = localDb.getAllSync(
        `SELECT * FROM local_checkpoints 
          WHERE latitude BETWEEN ? AND ? 
          AND longitude BETWEEN ? AND ?`,
        [minLat, maxLat, minLng, maxLng]
      );

      // Clean mapping sequence with bulletproof fallbacks to prevent undefined references
      const mappedOlis: EnrichedZone[] = (results || [])
        .map((row: any, idx: number) => {
          if (!row) return null;
// Guard: If the row doesn't have valid coordinates, skip calculating or set distance to Infinity
const hasValidCoords = row.latitude !== undefined && row.latitude !== null && row.longitude !== undefined && row.longitude !== null;

          const distance = hasValidCoords
  ? computeFallbackDistance(location.lat, location.lng, row.latitude, row.longitude)
  : Infinity;

          const tier = (row.rarity || 'common').toLowerCase();
          let prefix = 'Koodal';

          if (tier === 'uncommon') prefix = 'Vaigai';
          else if (tier === 'rare') prefix = 'Sangam';
          else if (tier === 'legendary') prefix = 'Pandiyan';

          const validStreet = row.street_name || null;
          const stylizedName = validStreet 
            ? `${prefix} ${tier === 'legendary' ? 'Oli' : 'Aura'} @ ${validStreet}`
            : row.name || `Aura Target ${idx}`;

          // Structural protection safeguard matching types
          const safeIdStr = row.id ? String(row.id) : `local_point_${idx}_${Date.now()}`;

          return {
            id: safeIdStr, 
            name: stylizedName,
            lat: Number(row.latitude || 0),
            lng: Number(row.longitude || 0),
            emoji: row.emoji || '✨',
            rarity: (row.rarity || 'common') as RarityTier, 
            description: row.description || 'Secure active grid checkpoint mapping signal routes.',
            isSurging: tier === 'legendary',
            distanceMetres: distance,
            // Fixed double string suffix layout bug ("away away right now")
            distanceLabel: distance > 1000 
              ? `${(distance / 1000).toFixed(1)}km away` 
              : `${Math.round(distance)}m away`
          };
        })
        .filter((z): z is EnrichedZone => z !== null)
        .sort((a, b) => a.distanceMetres - b.distanceMetres);

      setDbZones(mappedOlis);

      if (mappedOlis && mappedOlis.length > 0) {
        syncNearbyGeofences(mappedOlis);
      }
    } catch (err) {
      console.error("🚨 Localized radar database scanning failed:", err);
    } finally {
      setDbLoading(false);
    }
  };

  if (!isDemoMode) {
    scanLocalPerimeter();
  }
}, [location?.lat, location?.lng, isDemoMode]);

  async function handleTraceAura(zone: EnrichedZone) {
    if (!location) return;
    try {
      const path = await fetchAuraTrail(location.lat, location.lng, zone.lat, zone.lng);
      
      if (path && path.length > 0 && webViewRef.current) {
        webViewRef.current.postMessage(JSON.stringify({
          type: 'RENDER_TRAIL',
          coordinates: path
        }));
        return;
      }
    } catch (err) {
      console.warn("⚠️ Routing API limited or offline. Falling back to straight line mapping.");
    }

    if (webViewRef.current) {
      const directLine = [
        [location.lat, location.lng],
        [zone.lat, zone.lng]
      ];
      webViewRef.current.postMessage(JSON.stringify({
        type: 'RENDER_TRAIL',
        coordinates: directLine
      }));
    }
  }

  function handleClearTrail() {
    setIsAttuning(false);
    if (webViewRef.current) {
      webViewRef.current.postMessage(JSON.stringify({
        type: 'RENDER_TRAIL',
        coordinates: []
      }));

      const clearLineJs = `
        if (typeof map !== 'undefined' && window.currentTrail) {
          map.removeLayer(window.currentTrail);
          window.currentTrail = null;
        }
        true;
      `;
      webViewRef.current.injectJavaScript(clearLineJs);
    }
  }

  function handleCloseSheet() {
    setSheetOpen(false);
  }

  const openZone = useCallback((zoneId: string) => {
    const zoneMatch = zones.find(z => z.id === zoneId);
    if (zoneMatch) {
      setSelectedZone(zoneMatch);
      setSheetOpen(true);
    }
  }, [zones]);

  const handleWebViewMessage = (event: any) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'MARKER_TAP') {
        openZone(msg.zoneId);
      }
    } catch (err) {
      console.warn("WebView Message Error:", err);
    }
  };

  function handleExplorePress() {
    if (!location) return;
    if (exploration.state === 'idle' || exploration.state === 'claimed') {
      exploration.startExplore();
    }
  }

  function handleOliContinue() {
    setOliVisible(false);
    setTimeout(() => {
      if (location) exploration.startExplore();
    }, 400);
  }

  function handleGoOutside() {
    setOliVisible(false);
    exploration.resetExplore();
  }

  const currentLat = location?.lat ?? 9.9252;
  const currentLng = location?.lng ?? 78.1198;

  const leafletHTML = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
      <style>
        body, html, #map { margin: 0; padding: 0; height: 100%; width: 100%; background-color: #0e0e1a; }
        .custom-emoji-marker { font-size: 22px; text-align: center; line-height: 30px; }
        .oli-marker { color: #f0c040; font-size: 26px; font-weight: bold; text-shadow: 0 0 8px #f0c040; animation: pulse 1.5s infinite alternate; }
        @keyframes pulse { from { transform: scale(0.9); } to { transform: scale(1.1); } }
        
        .google-user-pointer {
          width: 14px !important; height: 14px !important;
          background-color: #007AFF; border: 3px solid #ffffff; border-radius: 50%;
          box-shadow: 0 0 10px rgba(0,122,255,0.6);
          transition: filter 0.4s ease-in-out, box-shadow 0.4s ease-in-out, background-color 0.4s;
        }
        .pointer-glow-hot {
          box-shadow: 0 0 22px #00e8c8, 0 0 35px rgba(0, 232, 200, 0.5) !important;
          background-color: #00e8c8 !important;
          filter: drop-shadow(0 0 8px #00e8c8);
        }
        
        .google-user-pulse { position: relative; }
        .google-user-pulse::after {
          content: ''; position: absolute; top: -12px; left: -12px; width: 32px; height: 32px;
          border-radius: 50%; background: rgba(0, 122, 255, 0.25); animation: map-ripple 2s infinite ease-out;
        }
        @keyframes map-ripple {
          0% { transform: scale(0.2); opacity: 0.8; }
          100% { transform: scale(1.8); opacity: 0; }
        }
        .footprint-marker { font-size: 13px; opacity: 0.6; animation: fadeTrail 14s forwards ease-in; text-align: center; }
        @keyframes fadeTrail {
          0% { opacity: 0.6; transform: scale(1); }
          75% { opacity: 0.25; }
          100% { opacity: 0; transform: scale(0.5); }
        }
      </style>
    </head>
    <body>
      <div id="map"></div>
      <script>
        var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([${currentLat}, ${currentLng}], 17);
        
        L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
          maxZoom: 20
        }).addTo(map);

        var userIcon = L.divIcon({ className: 'google-user-pointer google-user-pulse', iconSize: [14, 14], iconAnchor: [7, 7] });
        var userMarker = L.marker([${currentLat}, ${currentLng}], { icon: userIcon }).addTo(map);
        
        var zoneLayerGroup = L.layerGroup().addTo(map);
        var trailLayerGroup = L.layerGroup().addTo(map);
        var polylineLayerGroup = L.layerGroup().addTo(map); 
        var oliMarker = null;
        
        var lastKnownDistance = null;
        var lastPositionString = "";

        window.addEventListener('message', function(e) {
          var payload = JSON.parse(e.data);

          // 🌐 Inside the window.addEventListener('message') block of your leafletHTML:
const message = JSON.parse(event.data);

if (message.type === 'CLAIM_PULSE') {
  // Create a minimal, highly accurate circle marker at the claim site
  const pulseCircle = L.circle([message.lat, message.lng], {
    radius: 20,          // Perfectly matches your 20m safety radius!
    color: '#FFD700',    // Clean gold aura color accent
    weight: 2,
    fillColor: '#FFD700',
    fillOpacity: 0.4,
    className: 'subtle-claim-ping' // Attach custom styling
  }).addTo(map);

  // ⚡ Auto-cleanup: Smoothly drop opacity and wipe it from hardware memory after 800ms
  setTimeout(() => {
    map.removeLayer(pulseCircle);
  }, 800);
}
          
          if (payload.type === 'RENDER_TRAIL') {
            polylineLayerGroup.clearLayers();
            if (payload.coordinates && payload.coordinates.length > 0) {
              var leafletCoords = payload.coordinates.map(function(pt) {
                if (Array.isArray(pt)) return pt;
                if (pt.latitude !== undefined) return [pt.latitude, pt.longitude];
                return [pt.lat, pt.lng];
              });
              
              var activeTrailLine = L.polyline(leafletCoords, {
                color: '#f0c040',
                weight: 4,
                dashArray: '5, 5',
                opacity: 0.9
              }).addTo(polylineLayerGroup);
              
              map.fitBounds(activeTrailLine.getBounds(), { padding: [40, 40] });
            }
          }

          if (payload.type === 'UPDATE_STATE') {
            var uLat = payload.lat;
            var uLng = payload.lng;
            
            var currentPosString = uLat.toFixed(5) + "," + uLng.toFixed(5);
            if (lastPositionString !== "" && lastPositionString !== currentPosString) {
              var printIcon = L.divIcon({
                html: '<div class="footprint-marker">👣</div>',
                className: 'dummy-trail',
                iconSize: [16, 16],
                iconAnchor: [8, 8]
              });
              var oldCoords = lastPositionString.split(",");
              var trailMarker = L.marker([parseFloat(oldCoords[0]), parseFloat(oldCoords[1])], { icon: printIcon }).addTo(trailLayerGroup);
              
              setTimeout(function() {
                if(map.hasLayer(trailMarker)) { trailLayerGroup.removeLayer(trailMarker); }
              }, 14000);
            }
            lastPositionString = currentPosString;

            userMarker.setLatLng([uLat, uLng]);
            
            if (polylineLayerGroup.getLayers().length === 0) {
              map.panTo([uLat, uLng]);
            }

            zoneLayerGroup.clearLayers();
            var absoluteClosestDistance = Infinity;

            payload.zones.forEach(function(zone) {
              if(!zone.lat || !zone.lng) return; 
              
              var dLat = zone.lat - uLat;
              var dLng = zone.lng - uLng;
              var approxDist = Math.sqrt(dLat*dLat + dLng*dLng);
              if (!zone.isCollected && approxDist < absoluteClosestDistance) {
                absoluteClosestDistance = approxDist;
              }

              L.circle([zone.lat, zone.lng], {
                radius: ${COLLECT_RADIUS_METRES},
                color: zone.isCollected ? '#00e8c8' : '#f0c040',
                weight: 1,
                fillColor: zone.isCollected ? '#00e8c8' : '#f0c040',
                fillOpacity: 0.05
              }).addTo(zoneLayerGroup);

              var emojiIcon = L.divIcon({
                html: '<div class="custom-emoji-marker">' + zone.emoji + '</div>',
                className: 'dummy-class',
                iconSize: [30, 30],
                iconAnchor: [15, 15]
              });

              var marker = L.marker([zone.lat, zone.lng], { icon: emojiIcon }).addTo(zoneLayerGroup);
              marker.on('click', function() {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'MARKER_TAP', zoneId: zone.id }));
              });
            });

            var pointerElement = document.querySelector('.google-user-pointer');
            if (pointerElement) {
              if (lastKnownDistance !== null && absoluteClosestDistance < lastKnownDistance) {
                pointerElement.classList.add('pointer-glow-hot');
              } else if (lastKnownDistance !== null && absoluteClosestDistance > lastKnownDistance) {
                pointerElement.classList.remove('pointer-glow-hot');
              }
            }
            lastKnownDistance = absoluteClosestDistance;

            if (payload.floatingOli) {
              var oliIcon = L.divIcon({ html: '<div class="oli-marker">✦</div>', className: 'dummy-oli', iconSize: [30, 30], iconAnchor: [15, 15] });
              if (!oliMarker) {
                oliMarker = L.marker([payload.floatingOli.lat, payload.floatingOli.lng], { icon: oliIcon }).addTo(map);
              } else {
                oliMarker.setLatLng([payload.floatingOli.lat, payload.floatingOli.lng]);
              }
            } else if (oliMarker) {
              map.removeLayer(oliMarker);
              oliMarker = null;
            }
          }
        });
      </script>
    </body>
    </html>
  `;

 // =================================================================
// 🎨 JSX INTERFACE RENDERING HUB (FIXED LAYOUT)
// =================================================================
return (
  <SafeAreaView style={[s.safe, { flex: 1, backgroundColor: '#0C0F14' }]}>
    {/* 1. TOP HEADER BANNER */}
    <View style={s.topBar}>
      <Text style={s.brand}>NAADU</Text>
      <View style={s.topRight}>
        <View style={s.oliPill}>
          <Text style={s.oliStar}>✦</Text>
          <Text style={s.oliCount}>
            {isDemoMode ? `${demoAbsorbedCount} / ${DEMO_TOTAL_STEPS}` : `${realWorldAbsorbedCount}`} Oli
          </Text>
        </View>
      </View>
    </View>

    {/* 2. MODE CONTROLLER SWITCH */}
    <View style={s.controlBanner}>
      <View style={s.modeLabelGroup}>
        <Text style={s.modeTitle}>{isDemoMode ? "DEMO WALK MODE" : "REAL WORLD MAP MODE"}</Text>
        <Text style={s.modeSub}>
          {isDemoMode ? "Simulates local indoor paces" : "Tracks real landmarks in your surroundings"}
        </Text>
      </View>
      
      <Switch
        value={!isDemoMode}
        onValueChange={(value) => {
          setIsDemoMode(!value);
          exploration.resetExplore(); 
        }}
        trackColor={{ false: '#333', true: Colors.gold + '50' }}
        thumbColor={!isDemoMode ? Colors.gold : '#aaa'}
      />
    </View>

    {/* 3. HORIZONTAL RANGE FILTER DOCK */}
    <View style={{ paddingVertical: 10, backgroundColor: '#0C0F14', borderBottomWidth: 1, borderColor: '#1F293D', zIndex: 10 }}>
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 14, flexDirection: 'row', gap: 8 }}
      >
        {[
          { id: 'ALL', label: '🌐 All Auras', rangeText: 'Global View' },
          { id: 'V_NEARBY', label: '⚡ Ultra Close', rangeText: '≤ 150m' },
          { id: 'NEARBY', label: '👟 Walking', rangeText: '150m - 500m' },
          { id: 'FAR', label: '🚴 Neighborhood', rangeText: '500m - 1.5km' },
          { id: 'EXTREME', label: '🔭 Horizon', rangeText: '> 1.5km' },
        ].map((opt) => {
          const isSelected = activeRange === opt.id;
          return (
            <TouchableOpacity
              key={opt.id}
              activeOpacity={0.85}
              style={{
                backgroundColor: isSelected ? '#4E54C8' : '#141923',
                paddingVertical: 8,
                paddingHorizontal: 14,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: isSelected ? '#7F84EC' : '#222B3E',
                alignItems: 'center',
                justifyContent: 'center',
                minWidth: 105,
              }}
              onPress={() => setActiveRange(opt.id as any)}
            >
              <Text style={{ color: isSelected ? '#FFFFFF' : '#94A3B8', fontSize: 13, fontWeight: '700' }}>
                {opt.label}
              </Text>
              <Text style={{ color: isSelected ? '#CBD5E1' : '#64748B', fontSize: 10, marginTop: 2 }}>
                {opt.rangeText}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>

    {/* 4. RADAR PROXIMITY HUD STRIP */}
    <View style={[s.radarBar, (isTargetInRange && !isDemoMode) ? s.radarBarActive : undefined]}>
      <Text style={[s.radarPulseDot, (isTargetInRange && !isDemoMode) ? s.radarPulseDotActive : undefined]}>●</Text>
      <Text style={s.radarText}>
        {isDemoMode ? (
          <Text style={{ color: Colors.gold }}>✦ Demo Engine active · Walk inside room to trace signals</Text>
        ) : !closestTarget || closestTarget.id === 'fallback_idle' ? (
          <Text style={{ color: Colors.fg2 }}>Mapping local spatial lines...</Text>
        ) : isTargetInRange ? (
          <Text style={{ color: Colors.cyan, fontWeight: '700' }}>
            🎯 Arrived! You are inside {closestTarget.name} — Collect now!
          </Text>
        ) : (
          <Text style={{ color: Colors.fg }}>
            📍 Next Spot: <Text style={{ fontWeight: '600', color: Colors.gold }}>{closestTarget.name}</Text> is {closestTarget.distanceLabel}
          </Text>
        )}
      </Text>
    </View>

    {/* MAIN CONTENT WRAPPER */}
    <View style={{ flex: 1 }}>
      {/* 5. HARDWARE LEAFLET GEOLOCATION CANVAS VIEW */}
      <View style={[s.mapWrap, { height: '55%' }]}>
        {location ? (
          <WebView
            ref={webViewRef}
            originWhitelist={['*']}
            source={{ html: leafletHTML }}
            onMessage={handleWebViewMessage}
            domStorageEnabled={true}
            javaScriptEnabled={true}
            geolocationEnabled={true}
            style={{ backgroundColor: '#0e0e1a', flex: 1 }}
          />
        ) : (
          <View style={s.mapLoading}>
            <ActivityIndicator color={Colors.gold} size="large" />
            <Text style={s.mapLoadingText}>Awaiting secure GPS satellite feed...</Text>
          </View>
        )}

        <LinearGradient
          colors={['transparent', Colors.black]}
          style={s.mapFade}
          pointerEvents="none"
        />

        {isAttuning && (
          <View style={s.attuneHUD} pointerEvents="box-none">
            <View style={s.attuneCard}>
              <View style={s.attuneTextGroup}>
                <Text style={s.attuneIndicatorDot}>✦</Text>
                <Text style={s.attuneHUDText} numberOfLines={1}>
                  Attuning to <Text style={{ color: Colors.gold, fontWeight: '700' }}>{selectedZone?.name || 'Spot'}</Text>
                </Text>
              </View>
              <TouchableOpacity style={s.attuneCloseBtn} activeOpacity={0.7} onPress={handleClearTrail}>
                <Text style={s.attuneCloseText}>× Close Guide</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {isDemoMode && (
          <ExploreButton
            state={exploration.state}
            progress={exploration.progress}
            olisFound={demoAbsorbedCount}
            betaTarget={DEMO_TOTAL_STEPS}
            onPress={handleExplorePress}
          />
        )}
      </View>

      {/* 6. FIXED SUB-PANEL: SMOOTH INDEPENDENT LIST VIEWPORT */}
      <View style={{ height: '45%', backgroundColor: '#0C0F14' }}>
        {!isDemoMode ? (
          <>
            <Text style={[s.sectionLabel, { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 6, fontSize: 11, letterSpacing: 1 }]}>
              REAL SURROUNDING CHECKPOINTS
            </Text>
            
            <ScrollView 
              style={{ flex: 1, paddingHorizontal: 16 }} 
              showsVerticalScrollIndicator={true}
              contentContainerStyle={{ paddingBottom: 32 }}
            >
              {loading ? (
                <ActivityIndicator color={Colors.gold} style={{ marginTop: 24 }} />
              ) : sortedZones.length === 0 ? (
                <Text style={s.emptyText}>Scanning coordinates... Walk further out to sync hubs.</Text>
              ) : (
                sortedZones.map((item) => {
                  if (!item || !item.id) return null;
                  
                  // Structural safety alignment check against remote collections string arrays
                  const safeCollectedIds = (collectedZoneIds || []).map(id => id?.toString().trim());
                  const isCollectedAlready = safeCollectedIds.includes(item.id.toString().trim());
                  
                  // Explicit verification via target matching checks
                  const isWithinClaimRadius = location?.lat && location?.lng && 
                    canCollect(location.lat, location.lng, item.lat, item.lng);
                  
                  const tier = (item.rarity || 'common').toLowerCase();
                  const badgeColors: Record<string, string> = {
                    common: '#64748B',
                    uncommon: '#3B82F6',
                    rare: '#A855F7',
                    legendary: '#EAB308'
                  };

                  return (
                    <TouchableOpacity 
                      key={item.id}
                      activeOpacity={0.9}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        backgroundColor: item.isSurging ? '#1A1813' : '#141923',
                        borderRadius: 16,
                        padding: 14,
                        marginBottom: 12,
                        borderWidth: 1,
                        borderColor: item.isSurging ? '#EAB308' : '#1E293B',
                        opacity: isCollectedAlready ? 0.6 : 1,
                      }}
                      onPress={() => {
                        if (isWithinClaimRadius && !isCollectedAlready && !isProcessingClaim) {
                          setOliVisible(true);
                          setShowNativePulse(true);
                          triggerParticleBurst();
                          handleRealZoneCollected(item.id);
                        } else {
                          setSelectedZone(item);
                          setSheetOpen(true);
                        }
                      }}
                    >
                      <Text style={{ fontSize: 26, marginRight: 14 }}>{item.emoji}</Text>
                      
                      <View style={{ flex: 1, justifyContent: 'center' }}>
                        <Text style={{ color: '#F8FAFC', fontSize: 15, fontWeight: '600', marginBottom: 4 }} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <Text style={{ 
                          fontSize: 12, 
                          color: isWithinClaimRadius && !isCollectedAlready ? '#4ADE80' : '#94A3B8', 
                          fontWeight: isWithinClaimRadius && !isCollectedAlready ? '700' : '400' 
                        }}>
                          {isCollectedAlready 
                            ? "✨ Aura Collected" 
                            : isWithinClaimRadius 
                              ? "🎁 Near enough! Tap to Claim Aura!" 
                              : item.distanceLabel}
                        </Text>
                      </View>

                      <View style={{
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        borderRadius: 8,
                        marginLeft: 8,
                        backgroundColor: badgeColors[tier] || '#64748B'
                      }}>
                        <Text style={{ fontSize: 10, fontWeight: '800', color: '#FFFFFF' }}>
                          {item.rarity.toUpperCase()}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </>
        ) : (
          <View style={[s.demoPromptContainer, { padding: 20 }]}>
            <Text style={s.demoPromptText}>
              Exploring via Demo Walk Mode. Trigger room steps on the map button to aggregate Oli points or flip the switch above to explore your actual city lanes!
            </Text>
          </View>
        )}
      </View>
    </View>

    {/* PERSISTENT TRANSACTIONS MODALS */}
    <ZoneSheet
      zone={selectedZone}
      userLocation={location}
      open={sheetOpen} 
      isAlreadyCollected={selectedZone ? (collectedZoneIds || []).map(id => id?.toString().trim()).includes(selectedZone.id.toString().trim()) : false} 
      onClose={handleCloseSheet}
      onCollect={(zoneId) => {
        if (location && selectedZone?.lat && selectedZone?.lng && !isProcessingClaim) {
          if (canCollect(location.lat, location.lng, selectedZone.lat, selectedZone.lng)) {
            setOliVisible(true);
            setShowNativePulse(true);
            triggerParticleBurst();
            handleRealZoneCollected(zoneId);
          } else {
            console.warn("⚠️ Transaction Rejected: Out of bounds.");
          }
        }
      }}
      onProgressSync={(payload: ProgressPayload) => { console.log("Progress synced:", payload); }}
      onTracePath={(targetZone) => {
  if (targetZone?.lat && targetZone?.lng && webViewRef.current) {
    setSheetOpen(false);
    setIsAttuning(true); 

    // Safe number formatting to ensure Leaflet doesn't break
    const targetLat = Number(targetZone.lat);
    const targetLng = Number(targetZone.lng);

    const injectJs = `
      if (typeof map !== 'undefined') {
        var userLatLng = typeof userMarker !== 'undefined' ? userMarker.getLatLng() : map.getCenter();
        var targetLatLng = [${targetLat}, ${targetLng}];
        
        if (window.currentTrail) { map.removeLayer(window.currentTrail); }
        
        // 🌟 Hardcoded color fallback so it shows up instantly without CSS styling requirements
        window.currentTrail = L.polyline([userLatLng, targetLatLng], {
          color: '#EAB308', 
          weight: 5, 
          opacity: 0.9, 
          dashArray: '10, 15',
          interactive: false
        }).addTo(map);
        
        map.flyToBounds([userLatLng, targetLatLng], { padding: [50, 50], duration: 1.2 });
      }
      true;
    `;
    webViewRef.current.injectJavaScript(injectJs);
  }
}}
    />

    <SurgeModal
      zone={surgingZone}
      open={surgeOpen}
      onClose={() => setSurgeOpen(false)}
      onGo={() => { setSurgeOpen(false); if (surgingZone) openZone(surgingZone.id); }}
    />

    <OliClaimedScreen
  visible={oliVisible}
  olisFound={isDemoMode ? demoAbsorbedCount : realWorldAbsorbedCount}
  betaTarget={isDemoMode ? DEMO_TOTAL_STEPS : 0}

  // 🌟 Changed to look at justCollectedZone
  nearestZone={justCollectedZone ? {
    name: justCollectedZone.name,
    emoji: justCollectedZone.emoji,
    rarity: justCollectedZone.rarity,
    distanceLabel: `${Math.round(justCollectedZone.distanceMetres || 0)}m away`,
    description: justCollectedZone.description || '',
  } : null}
  onContinue={() => {
    setJustCollectedZone(null); // Clear it when closing the popup
    handleOliContinue();
  }}
  onGoOutside={handleGoOutside}
/>
  </SafeAreaView>
);
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.black },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  brand: { fontSize: 28, fontWeight: '900', color: Colors.gold, letterSpacing: 5 },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  oliPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.line, borderRadius: Radius.full, paddingVertical: 6, paddingHorizontal: 12 },
  oliStar:  { fontSize: 12, color: Colors.gold },
  oliCount: { fontSize: 12, color: Colors.gold, fontWeight: '600' },
  controlBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: Colors.surface, paddingVertical: 10, paddingHorizontal: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.line },
  modeLabelGroup: { flex: 1, paddingRight: 8 },
  modeTitle: { fontSize: 12, color: Colors.fg, fontWeight: '700', letterSpacing: 1 },
  modeSub: { fontSize: 11, color: Colors.fg2, marginTop: 1 },
  radarBar: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#11111e', paddingVertical: 10, paddingHorizontal: Spacing.md, borderBottomWidth: 1, borderBottomColor: '#222235' },
  radarBarActive: { backgroundColor: '#00e8c80d', borderBottomColor: '#00e8c825' },
  radarPulseDot: { fontSize: 10, color: '#444' },
  radarPulseDotActive: { color: Colors.cyan },
  radarText: { fontSize: FontSize.xs, flex: 1 },
  mapWrap: { height: MAP_HEIGHT, position: 'relative' },
  mapLoading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.ink },
  mapLoadingText: { color: Colors.fg2, marginTop: 12, fontSize: FontSize.sm },
  mapFade: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 40 },
  sectionLabel: { fontSize: FontSize.xs, color: Colors.fg3, letterSpacing: 3, paddingHorizontal: Spacing.md, paddingTop: Spacing.md, paddingBottom: Spacing.xs },
  zoneList: { flex: 1, paddingHorizontal: Spacing.md, marginTop: 4 },
  zoneRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.line, borderRadius: Radius.md, padding: 14, marginBottom: 8 },
  zoneRowDone: { borderColor: '#00e8c830', backgroundColor: '#00e8c808' },
  zrEmoji:  { fontSize: 20, width: 28, textAlign: 'center' },
  zrInfo:   { flex: 1 },
  zrName:   { fontSize: FontSize.base, fontWeight: '500', color: Colors.fg },
  zrDist:   { fontSize: FontSize.xs, color: Colors.fg2, marginTop: 2 },
  checkIcon:{ fontSize: 16, color: Colors.cyan },
  emptyText: { color: Colors.fg3, fontSize: FontSize.sm, textAlign: 'center', marginTop: 20 },
  demoPromptContainer: { flex: 1, padding: Spacing.lg, justifyContent: 'center', alignItems: 'center' },
  demoPromptText: { color: Colors.fg2, fontSize: FontSize.sm, textAlign: 'center', lineHeight: 20, fontStyle: 'italic' },
  
  attuneHUD: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 99,
    paddingHorizontal: Spacing.md,
  },
  attuneCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(14, 14, 26, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(240, 192, 64, 0.35)',
    borderRadius: Radius.full,
    paddingVertical: 8,
    paddingLeft: 14,
    paddingRight: 8,
    width: '100%',
    maxWidth: 340,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 6,
  },
  attuneTextGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  attuneIndicatorDot: {
    fontSize: 11,
    color: Colors.gold,
  },
  attuneHUDText: {
    fontSize: 12,
    color: Colors.fg,
    flex: 1,
  },
  attuneCloseBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    marginLeft: 8,
  },
  attuneCloseText: {
    fontSize: 11,
    color: Colors.fg2,
    fontWeight: '600',
  },
});