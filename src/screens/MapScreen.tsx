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
import { canCollect, COLLECT_RADIUS_METRES } from '../constants/zones';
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
  const R = 6371000; // meters
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

export default function MapScreen({
  playerName =  'Explorer',
  collectedZoneIds = [],
  onOliCollected,
  onZoneVisited,
}: {
  playerName?: string;
  collectedZoneIds?: string[];
  onOliCollected?: (totalOli: number) => void;
  onZoneVisited?: (zoneId: string) => void;
}) {
  const { location } = useLocation();
  const { zones: mockZones, loading: mockLoading } = useNearbyZones(location);
  const exploration = useExploration();
  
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

  // Unified controller switches sources instantly between mock simulation and real PostGIS locations
  // const zones = isDemoMode ? mockZones : dbZones;
  const loading = isDemoMode ? false : dbLoading;
  
  // 🎆 Kicks off our subtle zero-touch native animation overlay state
  const [showNativePulse, setShowNativePulse] = useState(false);

  const ANIMATION_DURATION = 700; 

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
    if (isDemoMode && location?.lat && location?.lng) {
      return generateAdaptiveDemoZones(location.lat, location.lng).map((z, index) => {
        const fakeDistance = Math.max(0, 150 - (demoSteps * 40)); 
        return {
          id: z.id,
          name: z.name,
          lat: z.lat,
          lng: z.lng,
          emoji: z.emoji || '✨',
          rarity: z.rarity || 'common',
          description: z.description,
          isSurging: z.rarity === 'legendary',
          distanceMetres: fakeDistance,
          distanceLabel: fakeDistance === 0 ? "Ready to Claim!" : `${fakeDistance}m away`,
          location: `POINT(${z.lng} ${z.lat})`
        };
      });
    }
    return dbZones;
  }, [isDemoMode, location?.lat, location?.lng, demoSteps, dbZones]);

  useEffect(() => {
    try {
      localDb.execSync(`
        CREATE TABLE IF NOT EXISTS local_checkpoints (
          id TEXT PRIMARY KEY,
          name TEXT,
          rarity TEXT,
          emoji TEXT,
          description TEXT,
          latitude REAL,
          longitude REAL
        );
      `);
      
      // 🌟 Migrate the schema safely ONCE at boot-up right here
      try {
        localDb.execSync(`ALTER TABLE local_checkpoints ADD COLUMN street_name TEXT;`);
      } catch {
        // Column already exists, safe to pass
      }
      
      console.log("⚓ Local SQLite storage framework safely anchored.");
    } catch (dbInitErr) {
      console.error("🚨 Failed to initialize local hardware storage:", dbInitErr);
    }
  }, []);

  const syncNearbyGeofences = async (listOfOlis: any[]) => {
    try {
      // 1. Structural Platform Check
      if (Platform.OS === 'android' && __DEV__ && !process.env.EXPO_PUBLIC_DEV_BUILD) {
        const isRegistered = await TaskManager.isTaskRegisteredAsync('BACKGROUND_OLI_RADAR').catch(() => false);
        if (!isRegistered) {
          console.log("⚠️ Android background tracking skipped: TaskManager not fully linked in Expo Go environment.");
          return;
        }
      }

      const { status } = await Location.requestBackgroundPermissionsAsync();
      if (status !== 'granted') return;

      // 2. Wrap task validation checks in individual safe blocks
      try {
        const isRunning = await TaskManager.isTaskRegisteredAsync('BACKGROUND_OLI_RADAR');
        if (isRunning) {
          await Location.stopGeofencingAsync('BACKGROUND_OLI_RADAR');
        }
      } catch (taskErr: any) { 
        console.log("⚠️ Handled native task bypass wrapper safely:", taskErr.message || taskErr);
      }

      if (!listOfOlis || listOfOlis.length === 0) return;

      // Filter optimization: track only the top 2 rarest elements
      const optimizedList = [...listOfOlis]
        .sort((a, b) => (b.rarity === 'legendary' ? 2 : 1) - (a.rarity === 'legendary' ? 2 : 1))
        .slice(0, 2);

      const activeTrackingZones = optimizedList.map((oli, index) => {
        const locString = oli.location || '';
        const cleanedCoords = locString.replace('POINT(', '').replace(')', '').split(' ');
        
        const longitude = cleanedCoords[0] ? parseFloat(cleanedCoords[0]) : (oli.lng || oli.longitude);
        const latitude = cleanedCoords[1] ? parseFloat(cleanedCoords[1]) : (oli.lat || oli.latitude);

        return {
          identifier: oli.id?.toString() || `geofence_${index}`,
          latitude: latitude,
          longitude: longitude,
          radius: 150,
          notifyOnEntry: true,
          notifyOnExit: false,
        };
      });

      // 3. Start Geofencing inside a safe evaluation block
      await Location.startGeofencingAsync('BACKGROUND_OLI_RADAR', activeTrackingZones);
      console.log(`📡 Native hardware geofencing registered for ${activeTrackingZones.length} targets.`);
    } catch (err: any) { 
      console.log("🚨 Geofence layout assignment bypassed safely to prevent component crash:", err.message || err);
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

  // =================================================================
  // 🔄 RE-SYNCHRONIZED LIFECYCLE EFFECT HOOK BLOCKS
  // =================================================================
  useEffect(() => {
    if (exploration.state === 'claimed') {
      console.log("🎉 Secure claim animation cycle initiated.");
      
      // 1. Kick off your visual feedback instantly
      setOliVisible(true);
      setShowNativePulse(true); // 🌟 Trigger the zero-touch Native UI animation pulse layer
      triggerParticleBurst(); // Custom visual function
      onOliCollected?.(exploration.olisFound);

      // 2. ⏳ THE TIMEOUT CLEANUP: Reset the state machine after the visual completes
      const animationTimer = setTimeout(() => {
        resetExplorationStateToScanning(); 
        setOliVisible(false);
      }, 1500); // Keep it crisp — 1.5 seconds max!

      return () => clearTimeout(animationTimer);
    }
  }, [exploration.state]); // 🌟 REMOVED 'location' to prevent infinite multi-trigger loops while walking!

  useEffect(() => {
    const surging = zones.find(z => z.isSurging);
    if (surging && !surgingZone) {
      setSurgingZone(surging);
      setSurgeOpen(true);
    }
  }, [zones]);

  // Synchronizes your layout state directly with the inner rendering engine of the Leaflet layer
  useEffect(() => {
    if (location && webViewRef.current) {
      const dataPayload = {
        type: 'UPDATE_STATE',
        lat: location.lat,
        lng: location.lng,
        zones: zones ? zones.map(z => ({
          id: z.id?.toString(),
          lat: z.lat,
          lng: z.lng,
          emoji: z.emoji || '✨',
          isCollected: collectedZoneIds.includes(z.id?.toString()),
          rarity: z.rarity || 'common'
        })) : [],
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
        console.log("🔄 Syncing neighborhood grid from Supabase...");

        // 1. Ensure the local SQLite table matches our new schema layout
        localDb.execSync(`
          ALTER TABLE local_checkpoints ADD COLUMN street_name TEXT;
        `);
      } catch (schemaErr) {
        // Silent catch: Column already exists in SQLite, proceed safely
      }

      try {
        // 2. Fetch fresh PostGIS verified data from your version 2 RPC routine
        const { data: remoteOlis, error: remoteError } = await supabase.rpc('get_nearby_olis_v2', {
          user_lat: location.lat,
          user_lng: location.lng,
          radius_meters: 2000.0 // Scan a 2km radius around your exact home coordinates
        });

        if (remoteError) {
          console.error("🚨 Remote fetch failure during sync:", remoteError);
          return;
        }

        if (remoteOlis && remoteOlis.length > 0) {
          // 3. Clear existing local checkpoints inside this neighborhood radius to avoid primary key collisions
          localDb.execSync(`DELETE FROM local_checkpoints`);

          // 4. Batch insert the new PostGIS structures into your local hardware cache
          for (const oli of remoteOlis) {
            localDb.runSync(
              `INSERT OR REPLACE INTO local_checkpoints 
                (id, name, rarity, emoji, description, latitude, longitude, street_name) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                oli.id.toString(),
                oli.name,
                oli.rarity,
                oli.emoji,
                oli.description,
                oli.latitude,
                oli.longitude,
                oli.street_name // Successfully seeds local layout column
              ]
            );
          }
          console.log(`✅ Cache synchronized! Saved ${remoteOlis.length} local checkpoints around your home.`);
        }
      } catch (syncErr) {
        console.error("🚨 Production synchronization loop crashed:", syncErr);
      }
    };

    syncSupabaseToLocalSQLite();
  }, [location?.lat, location?.lng, isDemoMode]);

  // =================================================================
  // 🛰️ LOCALIZED RADAR ENGINE WITH OFFLINE STREET PARSING
  // =================================================================
  useEffect(() => {
    const scanLocalPerimeter = async () => {
      if (!location?.lat || !location?.lng) return;

      // Distance Threshold: Only execute query cycles if the player moves more than 15 meters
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
        // High-speed bounding box calculation (Haversine approximation filter)
        const latBound = 1500 / 111000; 
        const lngBound = 1500 / (111000 * Math.cos(location.lat * Math.PI / 180));

        const minLat = location.lat - latBound;
        const maxLat = location.lat + latBound;
        const minLng = location.lng - lngBound;
        const maxLng = location.lng + lngBound;

        // Sync execution directly against internal storage hardware
        const results: any[] = localDb.getAllSync(
          `SELECT * FROM local_checkpoints 
           WHERE latitude BETWEEN ? AND ? 
           AND longitude BETWEEN ? AND ?`,
          [minLat, maxLat, minLng, maxLng]
        );

        // Convert the local database rows into structured frontend UI cards
        const mappedOlis: EnrichedZone[] = results
          .map((row: any) => {
            const distance = computeFallbackDistance(
              location.lat, location.lng, 
              row.latitude, row.longitude
            );

            // Synchronize naming convention framework with online PostGIS dataset
            const tier = (row.rarity || 'common').toLowerCase();
            let prefix = 'Koodal';

            if (tier === 'uncommon') {
              prefix = 'Vaigai';
            } else if (tier === 'rare') {
              prefix = 'Sangam';
            } else if (tier === 'legendary') {
              prefix = 'Pandiyan';
            }

            // Safe fallback: check row.street_name directly. If it doesn't exist yet, use row.name
            const validStreet = row.street_name || null;
            const stylizedName = validStreet 
              ? `${prefix} ${tier === 'legendary' ? 'Oli' : 'Aura'} @ ${validStreet}`
              : row.name;

            return {
              id: row.id?.toString(),
              name: stylizedName,
              lat: row.latitude,
              lng: row.longitude,
              emoji: row.emoji || '✨',
              rarity: row.rarity || 'common',
              description: row.description || 'Secure active grid checkpoint mapping signal routes.',
              isSurging: row.rarity === 'legendary',
              distanceMetres: distance,
              distanceLabel: distance > 1000 
                ? `${(distance / 1000).toFixed(1)}km away` 
                : `${Math.round(distance)}m away`,
              location: `POINT(${row.longitude} ${row.latitude})`
            };
          })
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
      if (path && webViewRef.current) {
        webViewRef.current.postMessage(JSON.stringify({
          type: 'RENDER_TRAIL',
          coordinates: path
        }));
      }
    } catch (err) {
      console.warn("Path Tracing Failed: ", err);
    }
  }

  function handleClearTrail() {
    setIsAttuning(false);
    if (webViewRef.current) {
      // 1. Clear any multi-point router lines
      webViewRef.current.postMessage(JSON.stringify({
        type: 'RENDER_TRAIL',
        coordinates: []
      }));

      // 2. Clear the direct straight line marker path explicitly from the map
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

  const handleRealZoneCollected = useCallback((zoneId: string) => {
    onZoneVisited?.(zoneId);
    recordVisit();
  }, [onZoneVisited, recordVisit]);

  const sortedZones = [...zones].sort((a, b) => {
    if (a.isSurging && !b.isSurging) return -1;
    if (!a.isSurging && b.isSurging) return 1;
    return a.distanceMetres - b.distanceMetres;
  });

  const unvisitedRealZones = sortedZones.filter(z => !collectedZoneIds.includes(z.id));
  const closestTarget = unvisitedRealZones[0] || sortedZones[0]; 
  const isTargetInRange = location && closestTarget && closestTarget.lat && closestTarget.lng && canCollect(
    location.lat, location.lng, closestTarget.lat, closestTarget.lng
  );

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

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.topBar}>
        <Text style={s.brand}>NAADU</Text>
        <View style={s.topRight}>
          <View style={s.oliPill}>
            <Text style={s.oliStar}>✦</Text>
            <Text style={s.oliCount}>{exploration.olisFound} Oli</Text>
          </View>
        </View>
      </View>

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

      <View style={[s.radarBar, (isTargetInRange && !isDemoMode) ? s.radarBarActive : undefined]}>
        <Text style={[s.radarPulseDot, (isTargetInRange && !isDemoMode) ? s.radarPulseDotActive : undefined]}>●</Text>
        <Text style={s.radarText}>
          {isDemoMode ? (
            <Text style={{ color: Colors.gold }}>✦ Demo Engine active · Walk inside room to trace signals</Text>
          ) : !closestTarget ? (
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

      <View style={s.mapWrap}>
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

        {/* Persistent Attune Overlay HUD Banner */}
        {isAttuning && (
          <View style={s.attuneHUD} pointerEvents="box-none">
            <View style={s.attuneCard}>
              <View style={s.attuneTextGroup}>
                <Text style={s.attuneIndicatorDot}>✦</Text>
                <Text style={s.attuneHUDText} numberOfLines={1}>
                  Attuning to <Text style={{ color: Colors.gold, fontWeight: '700' }}>{selectedZone?.name || 'Spot'}</Text>
                </Text>
              </View>
              <TouchableOpacity 
                style={s.attuneCloseBtn} 
                activeOpacity={0.7} 
                onPress={handleClearTrail}
              >
                <Text style={s.attuneCloseText}>× Close Guide</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {isDemoMode && (
          <ExploreButton
            state={exploration.state}
            progress={exploration.progress}
            olisFound={exploration.olisFound}
            betaTarget={exploration.betaTarget}
            onPress={handleExplorePress}
          />
        )}
      </View>

      {!isDemoMode ? (
        <>
          <Text style={s.sectionLabel}>REAL SURROUNDING CHECKPOINTS</Text>
          <ScrollView 
            style={s.zoneList} 
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 40 }}
          >
            {loading ? (
              <ActivityIndicator color={Colors.gold} style={{ marginTop: 24 }} />
            ) : sortedZones.length === 0 ? (
              <Text style={s.emptyText}>Scanning coordinates... Walk further out to sync hubs.</Text>
            ) : (
              sortedZones.map((zone) => {
                const isCollected = collectedZoneIds.includes(zone.id);
                return (
                  <TouchableOpacity key={zone.id}
                    style={[s.zoneRow, isCollected && s.zoneRowDone]}
                    onPress={() => openZone(zone.id)}>
                    <Text style={s.zrEmoji}>{zone.emoji}</Text>
                    <View style={s.zrInfo}>
                      <Text style={s.zrName}>{zone.name}</Text>
                      <Text style={s.zrDist}>
                        {zone.distanceLabel}
                        {isCollected ? ' · Visited ✓' : ' · Walk here to unlock'}
                      </Text>
                    </View>
                    {isCollected && <Text style={s.checkIcon}>✓</Text>}
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </>
      ) : (
        <View style={s.demoPromptContainer}>
          <Text style={s.demoPromptText}>
            Exploring via Demo Walk Mode. Trigger room steps on the map button to aggregate Oli points or flip the switch above to explore your actual city lanes!
          </Text>
        </View>
      )}

      <ZoneSheet
        zone={selectedZone}
        userLocation={location}
        open={sheetOpen} 
        isAlreadyCollected={selectedZone ? collectedZoneIds.includes(selectedZone.id) : false} 
        onClose={handleCloseSheet}
        onCollect={(zoneId) => {
          if (location && selectedZone?.lat && selectedZone?.lng) {
            const isPhysicallyHere = canCollect(location.lat, location.lng, selectedZone.lat, selectedZone.lng);
            
            if (isPhysicallyHere) {
              console.log("🔒 Proximity match! Processing real collect transaction:", zoneId);
              handleRealZoneCollected(zoneId);
            } else {
              console.warn("⚠️ Transaction Rejected: Out of bounds.");
            }
          }
        }}
        onProgressSync={(payload: ProgressPayload) => {
          console.log("Progress synced:", payload);
        }}
        onTracePath={(targetZone) => {
          if (targetZone?.lat && targetZone?.lng && webViewRef.current) {
            setSheetOpen(false);
            setIsAttuning(true); 
            
            const injectJs = `
              if (typeof map !== 'undefined') {
                var userLatLng = typeof userMarker !== 'undefined' ? userMarker.getLatLng() : map.getCenter();
                var targetLatLng = [${targetZone.lat}, ${targetZone.lng}];
                if (window.currentTrail) { map.removeLayer(window.currentTrail); }
                
                window.currentTrail = L.polyline([userLatLng, targetLatLng], {
                  color: '#f0c040',
                  weight: 4,
                  opacity: 0.8,
                  dashArray: '8, 12',
                  className: 'aura-trail-pulse'
                }).addTo(map);
                
                map.flyToBounds([userLatLng, targetLatLng], {
                  padding: [60, 60],
                  duration: 1.2,
                  easeLinearity: 0.25
                });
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
        olisFound={exploration.olisFound}
        betaTarget={exploration.betaTarget}
        nearestZone={closestTarget ? {
          name: closestTarget.name,
          emoji: closestTarget.emoji,
          rarity: closestTarget.rarity,
          distanceLabel: closestTarget.distanceLabel,
          description: closestTarget.description,
        } : null}
        onContinue={handleOliContinue}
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