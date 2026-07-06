import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  Dimensions, ActivityIndicator, Switch, Modal, Animated, Linking, Platform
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

import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

const { height: SH } = Dimensions.get('window');
const MAP_HEIGHT = SH * 0.45;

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

  const [dbZones, setDbZones] = useState<EnrichedZone[]>([]);
  const [dbLoading, setDbLoading] = useState(false);
  const [isRecalibrating, setIsRecalibrating] = useState(false);

  const [selectedZone, setSelectedZone] = useState<EnrichedZone | null>(null);
  const [surgingZone, setSurgingZone] = useState<EnrichedZone | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [surgeOpen, setSurgeOpen] = useState(false);
  const [oliVisible, setOliVisible] = useState(false);
  const [isAttuning, setIsAttuning] = useState(false); 
  
  const webViewRef = useRef<WebView>(null);
  const mapRef = useRef<any>(null);

  const [rawLocation, setRawLocation] = useState<Location.LocationObject | null>(null);
  const [verifiedCoordinate, setVerifiedCoordinate] = useState<{ latitude: number; longitude: number } | null>(null);
  const [isInitialLockAcquired, setIsInitialLockAcquired] = useState<boolean>(false);

  const proximityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [activeTriggeredOli, setActiveTriggeredOli] = useState<any>(null);

  const liveStepBaselineRef = useRef<number>(0);
  const [currentWalkingSessionSteps, setCurrentWalkingSessionSteps] = useState<number>(0);

  const zones = isDemoMode ? mockZones : dbZones;
  const loading = isDemoMode ? mockLoading : dbLoading;

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371; 
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; 
  };

  const filterAndSanitizeCoordinate = (
    newLat: number, 
    newLon: number, 
    hardwareStepCount: number
  ): { latitude: number; longitude: number } | null => {
    
    if (!verifiedCoordinate) {
      liveStepBaselineRef.current = hardwareStepCount; 
      return { latitude: newLat, longitude: newLon };
    }

    const distanceMovedKms = calculateDistance(
      verifiedCoordinate.latitude, 
      verifiedCoordinate.longitude, 
      newLat, 
      newLon
    );
    
    const stepDelta = hardwareStepCount - liveStepBaselineRef.current;

    if (distanceMovedKms > 0.015 && stepDelta < 5) {
      console.log("🛡️ Catch Loop: Suppressed GPS drift because physical step threshold wasn't met.");
      return verifiedCoordinate; 
    }

    if (distanceMovedKms > 0.015 && stepDelta >= 5) {
      console.log(`⚙️ Catch Loop Engaged! Walking verified. Steps: +${stepDelta}. Advancing radar...`);
      liveStepBaselineRef.current = hardwareStepCount; 
      return { latitude: newLat, longitude: newLon };
    }

    return verifiedCoordinate;
  };

  const syncNearbyGeofences = async (listOfOlis: any[]) => {
    try {
      if (Platform.OS === 'android' && __DEV__ && !process.env.EXPO_PUBLIC_DEV_BUILD) {
        const isRegistered = await TaskManager.isTaskRegisteredAsync('BACKGROUND_OLI_RADAR').catch(() => false);
        if (!isRegistered) {
          console.log("⚠️ Android background tracking skipped: TaskManager not fully linked in Expo Go environment.");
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

      if (!listOfOlis || listOfOlis.length === 0) return;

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

      await Location.startGeofencingAsync('BACKGROUND_OLI_RADAR', activeTrackingZones);
      console.log(`📡 Native hardware geofencing registered for ${activeTrackingZones.length} targets.`);
    } catch (err: any) {
      console.log("🚨 Geofence layout assignment bypassed safely to prevent component crash:", err.message || err);
    }
  };

  const handleRecalibration = async () => {
    try {
      setIsRecalibrating(true); 
      
      const freshLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.BestForNavigation,
      });
      
      const verifiedFirstPoint = filterAndSanitizeCoordinate(
        freshLocation.coords.latitude,
        freshLocation.coords.longitude,
        currentWalkingSessionSteps 
      );
      if (verifiedFirstPoint) {
        setVerifiedCoordinate(verifiedFirstPoint);
        
        mapRef.current?.animateToRegion({
          latitude: verifiedFirstPoint.latitude,
          longitude: verifiedFirstPoint.longitude,
          latitudeDelta: 0.005,
          longitudeDelta: 0.005,
        }, 1000);
      }
      
    } catch (error) {
      console.error("Satellite sync failed:", error);
    } finally {
      setIsRecalibrating(false); 
    }
  };

  useEffect(() => {
    if (exploration.state === 'claimed' && location) {
      setOliVisible(true);
      onOliCollected?.(exploration.olisFound);
    }
  }, [exploration.state, location]);

  useEffect(() => {
    const surging = zones.find(z => z.isSurging);
    if (surging && !surgingZone) {
      setSurgingZone(surging);
      setSurgeOpen(true);
    }
  }, [zones]);

  useEffect(() => {
    if (verifiedCoordinate && webViewRef.current) {
      const renderRealZones = !isDemoMode || exploration.isBetaDone;
      
      const dataPayload = {
        type: 'UPDATE_STATE',
        lat: verifiedCoordinate.latitude,
        lng: verifiedCoordinate.longitude,
        zones: renderRealZones ? zones.map(z => ({
          id: z.id,
          lat: z.lat,
          lng: z.lng,
          emoji: z.emoji,
          isCollected: collectedZoneIds.includes(z.id),
          rarity: z.rarity
        })) : [],
        floatingOli: isDemoMode ? exploration.floatingOli : null
      };
      webViewRef.current.postMessage(JSON.stringify(dataPayload));
    }
  }, [verifiedCoordinate, zones, exploration.floatingOli, isDemoMode, exploration.isBetaDone, collectedZoneIds]);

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

  useEffect(() => {
    const getLocalizedName = async (
      lat: number, 
      lng: number, 
      fallbackPrefix: string, 
      suffix: string, 
      index: number
    ): Promise<string> => {
      try {
        const addressResult = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
        if (addressResult && addressResult.length > 0) {
          const place = addressResult[0];
          const neighborhood = place.district || place.subregion || place.street;
          if (neighborhood) return `${neighborhood} ${suffix} #${100 + (index % 900)}`;
        }
      } catch (error) {
        console.warn("⚠️ Reverse geography lookup timed out:", error);
      }
      return `${fallbackPrefix} ${suffix} #${100 + (index % 900)}`;
    };

    const fetchSurroundingOlis = async () => {
      if (!isInitialLockAcquired) {
        console.log("⏳ Radar suspended: Waiting for cold-boot satellite stabilization...");
        return;
      }

      if (verifiedCoordinate?.latitude && verifiedCoordinate?.longitude) {
        if (!isDemoMode) setDbLoading(true);
        try {
          const currentLat = verifiedCoordinate.latitude;
          const currentLng = verifiedCoordinate.longitude;

          const { data, error } = await supabase.rpc('get_nearby_olis', {
            user_lat: currentLat,
            user_long: currentLng,
            radius_meters: 1500.0
          });

          if (error) {
            console.error("Database tracking loop error:", error);
            return;
          }

          if (data) {
            const mappingPromises = data.map(async (oli: any, index: number) => {
              const targetLat = oli.latitude ?? oli.lat;
              const targetLng = oli.longitude ?? oli.lng;
              
              let distance = parseFloat(oli.distance_meters || '0');
              if (distance === 0) {
                distance = computeFallbackDistance(currentLat, currentLng, targetLat, targetLng);
              }
              
              const tier = (oli.rarity || 'common').toLowerCase();
              let suffix = tier === 'legendary' ? 'Oli Castle' : tier === 'rare' ? 'Aura Arangam' : tier === 'uncommon' ? 'Oli Peedam' : 'Aura Kalam';
              
              let defaultPrefix = 'Koodal'; 
              if (targetLat >= 10.7 && targetLat <= 10.9) defaultPrefix = 'Woraiyur';
              if (targetLat >= 13.5 && targetLat <= 13.7) defaultPrefix = 'Chandragiri';

              const finalDynamicName = await getLocalizedName(targetLat, targetLng, defaultPrefix, suffix, index);

              return {
                id: oli.id.toString(),
                name: finalDynamicName, 
                lat: targetLat,
                lng: targetLng,
                emoji: oli.emoji || '✨',
                rarity: oli.rarity || 'common',
                description: oli.description || 'Secure active grid checkpoint mapping signal routes.',
                isSurging: oli.rarity === 'legendary',
                distanceMetres: distance,
                distanceLabel: distance > 1000 ? `${(distance / 1000).toFixed(1)}km away` : `${Math.round(distance)}m away`,
                location: oli.location 
              };
            });

            const mappedOlis = await Promise.all(mappingPromises);
            setDbZones(mappedOlis);

            const nodeInRange = mappedOlis.find(oli => oli.distanceMetres <= 25);

            if (nodeInRange) {
              if (activeTriggeredOli?.id !== nodeInRange.id) {
                if (!proximityTimerRef.current) {
                  console.log(`⏱️ Proximity detected for ${nodeInRange.name}. Starting 3s validation...`);
                  
                  proximityTimerRef.current = setTimeout(() => {
                    console.log(`🎯 Verified! Firing natural popup for: ${nodeInRange.name}`);
                    setActiveTriggeredOli(nodeInRange); 
                    proximityTimerRef.current = null;
                  }, 3000); 
                }
              }
            } else {
              if (proximityTimerRef.current) {
                console.log("🛑 Player drifted out of target perimeter. Intercepting false trigger.");
                clearTimeout(proximityTimerRef.current);
                proximityTimerRef.current = null;
              }
            }

            if (mappedOlis && mappedOlis.length > 0) {
              syncNearbyGeofences(mappedOlis);
            }
          }
        } catch (err) {
          console.error("Radar hook failed to fetch:", err);
        } finally {
          setDbLoading(false);
        }
      }
    };

    fetchSurroundingOlis();
  }, [verifiedCoordinate?.latitude, verifiedCoordinate?.longitude, isDemoMode, isInitialLockAcquired]);

  useEffect(() => {
    if (isRecalibrating) return;

    let locationSubscriber: any;

    const startTrackingPipeline = async () => {
      locationSubscriber = await Location.watchPositionAsync({
        accuracy: Location.Accuracy.High,
        distanceInterval: 8, 
      }, (location) => {
        setRawLocation(location);

        const cleanTarget = filterAndSanitizeCoordinate(
          location.coords.latitude,
          location.coords.longitude,
          currentWalkingSessionSteps
        );

        if (cleanTarget) {
          setVerifiedCoordinate(cleanTarget);
        }
      });
    };

    startTrackingPipeline();

    return () => {
      if (locationSubscriber) locationSubscriber.remove();
    };
  }, [isRecalibrating, currentWalkingSessionSteps]);

  useEffect(() => {
    const secureInitialSatelliteLock = async () => {
      try {
        if (!isDemoMode) setDbLoading(true);
        console.log("🛰️ System Boot: Capturing home coordinates...");

        const initialLocation = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });

        const homePoint = {
          latitude: initialLocation.coords.latitude,
          longitude: initialLocation.coords.longitude
        };

        setVerifiedCoordinate(homePoint);

        mapRef.current?.animateToRegion({
          latitude: homePoint.latitude,
          longitude: homePoint.longitude,
          latitudeDelta: 0.005,
          longitudeDelta: 0.005,
        }, 0);

        setIsInitialLockAcquired(true);

      } catch (error) {
        console.error("❌ Home boot initialization failed:", error);
      } finally {
        setDbLoading(false);
      }
    };

    secureInitialSatelliteLock();
  }, []);

  async function handleTraceAura(zone: EnrichedZone) {
    if (!verifiedCoordinate) return;
    try {
      const path = await fetchAuraTrail(verifiedCoordinate.latitude, verifiedCoordinate.longitude, zone.lat, zone.lng);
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
  const isTargetInRange = verifiedCoordinate && closestTarget && closestTarget.lat && closestTarget.lng && canCollect(
    verifiedCoordinate.latitude, verifiedCoordinate.longitude, closestTarget.lat, closestTarget.lng
  );

  function handleExplorePress() {
    if (!verifiedCoordinate) return;
    if (exploration.state === 'idle' || exploration.state === 'claimed') {
      exploration.startExplore();
    }
  }

  const currentLat = verifiedCoordinate?.latitude ?? 9.9252;
  const currentLng = verifiedCoordinate?.longitude ?? 78.1198;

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
        L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { maxZoom: 20 }).addTo(map);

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
          
          if (payload.type === 'RENDER_TRAIL') {
            polylineLayerGroup.clearLayers();
            if (payload.coordinates && payload.coordinates.length > 0) {
              var leafletCoords = payload.coordinates.map(function(pt) {
                if (Array.isArray(pt)) return pt;
                if (pt.latitude !== undefined) return [pt.latitude, pt.longitude];
                return [pt.lat, pt.lng];
              });
              var activeTrailLine = L.polyline(leafletCoords, {
                color: '#f0c040', weight: 4, dashArray: '5, 5', opacity: 0.9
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
                html: '<div class="footprint-marker">👣</div>', className: 'dummy-trail', iconSize: [16, 16], iconAnchor: [8, 8]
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
                radius: ${COLLECT_RADIUS_METRES}, color: zone.isCollected ? '#00e8c8' : '#f0c040', weight: 1, fillColor: zone.isCollected ? '#00e8c8' : '#f0c040', fillOpacity: 0.05
              }).addTo(zoneLayerGroup);

              var emojiIcon = L.divIcon({
                html: '<div class="custom-emoji-marker">' + zone.emoji + '</div>', className: 'dummy-class', iconSize: [30, 30], iconAnchor: [15, 15]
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
          value={isDemoMode}
          onValueChange={(val) => {
            setIsDemoMode(val);
            exploration.resetExplore(); 
          }}
          trackColor={{ false: '#333', true: Colors.gold + '50' }}
          thumbColor={isDemoMode ? Colors.gold : '#aaa'}
        />
      </View>

      <View style={{ height: MAP_HEIGHT, width: '100%' }}>
        {dbLoading && (
          <ActivityIndicator size="large" color={Colors.gold} style={StyleSheet.absoluteFill} />
        )}
        <WebView
          ref={webViewRef}
          source={{ html: leafletHTML }}
          onMessage={handleWebViewMessage}
          style={{ flex: 1 }}
        />
      </View>

      {/* ✅ FIXED: Changed oliName to name based on error info from image_ed7dc4.png */}
      {activeTriggeredOli && (
  <OliClaimedScreen
    visible={!!activeTriggeredOli}
    olisFound={exploration.olisFound}
    betaTarget={5} // Set this to whatever your beta milestone target number is (e.g., 5 or 10)
    nearestZone={activeTriggeredOli} 
    onContinue={() => setActiveTriggeredOli(null)}
    onGoOutside={() => {
      setActiveTriggeredOli(null);
      setIsDemoMode(false); // Disables indoor demo mode to take them outside
    }}
  />
)}

      <ScrollView style={{ flex: 1, padding: Spacing.md }}>
        {sortedZones.map((zone) => (
          <TouchableOpacity 
            key={zone.id} 
            style={s.zoneList}
            onPress={() => {
              setSelectedZone(zone);
              setSheetOpen(true);
            }}
          >
            <Text style={{ color: '#FFF', fontWeight: '600' }}>{zone.name}</Text>
            <Text style={{ color: Colors.gold }}>{zone.distanceLabel}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* ✅ FIXED: Changed isOpen to open based on error info from image_ed7dc4.png */}
      {selectedZone && (
        <ZoneSheet
          open={sheetOpen}
          zone={selectedZone}
          onClose={handleCloseSheet}
          userLocation={location}
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.black },
  topBar: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
    borderBottomWidth: 1, borderBottomColor: '#111'
  },
  brand: { fontSize: FontSize.xl, fontWeight: '900', color: '#FFFFFF', letterSpacing: 1 },
  topRight: { flexDirection: 'row', alignItems: 'center' },
  oliPill: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#111',
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: '#222'
  },
  oliStar: { color: Colors.gold, marginRight: 4, fontSize: 14 },
  oliCount: { color: '#FFFFFF', fontSize: 13, fontWeight: 'bold' },
  controlBanner: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#0a0a12', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
    borderBottomWidth: 1, borderBottomColor: '#1a1a26'
  },
  modeLabelGroup: { flex: 1, marginRight: 16 },
  modeTitle: { fontSize: 11, fontWeight: 'bold', color: '#FFFFFF', letterSpacing: 0.5 },
  modeSub: { fontSize: 10, color: Colors.fg2, marginTop: 2 },
  radarBar: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#111',
    paddingHorizontal: Spacing.md, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#222'
  },
  radarBarActive: { backgroundColor: '#002b24', borderBottomColor: '#004d40' },
  radarPulseDot: { color: Colors.fg2, fontSize: 10, marginRight: 8 },
  radarPulseDotActive: { color: Colors.cyan },
  radarText: { fontSize: 12, color: Colors.fg, flex: 1 },
  mapWrap: { height: MAP_HEIGHT, width: '100%', position: 'relative', backgroundColor: '#0e0e1a' },
  mapLoading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0e0e1a' },
  mapLoadingText: { color: Colors.fg2, fontSize: 12, marginTop: 12 },
  mapFade: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 40 },
  
  // 🛰️ FLOATING CONTROL BUTTON CONTAINER STYLES
  floatingControlsContainer: {
    position: 'absolute',
    right: 16,
    bottom: 24, 
    flexDirection: 'column',
    gap: 12,
    zIndex: 999
  },
  recalibrateButton: {
    backgroundColor: '#1E1E24', 
    borderColor: '#FFD700', 
    borderWidth: 1.5,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledButton: {
    opacity: 0.6,
    borderColor: '#7F8C8D',
  },
  recalibrateButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },

  // Persistent Attune HUD Overlay Styles
  attuneHUD: {
    position: 'absolute', top: 12, left: 12, right: 12,
    zIndex: 99, alignItems: 'center'
  },
  attuneCard: {
    backgroundColor: 'rgba(10, 10, 18, 0.95)', borderWidth: 1, borderColor: '#333',
    padding: 12, borderRadius: Radius.md, width: '100%',
    shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 6, elevation: 4
  },
  attuneTextGroup: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  attuneIndicatorDot: { color: Colors.gold, marginRight: 6, fontSize: 12 },
  attuneHUDText: { color: '#FFFFFF', fontSize: 12, flex: 1 },
  safetyProtocolDisclaimer: { color: Colors.fg2, fontSize: 10, fontStyle: 'italic', marginBottom: 8, paddingLeft: 14 },
  attuneCloseBtn: {
    alignSelf: 'flex-end', backgroundColor: '#222', paddingHorizontal: 10,
    paddingVertical: 4, borderRadius: 4, borderWidth: 1, borderColor: '#444'
  },
  attuneCloseText: { color: '#FFFFFF', fontSize: 11, fontWeight: '600' },

  sectionLabel: {
    fontSize: 10, fontWeight: 'bold', color: Colors.fg2,
    paddingHorizontal: Spacing.md, marginTop: Spacing.md, marginBottom: 8, letterSpacing: 1
  },
  zoneList: { flex: 1, backgroundColor: Colors.black, paddingHorizontal: Spacing.md },
  emptyText: { color: Colors.fg2, fontSize: 12, textAlign: 'center', marginTop: 32, fontStyle: 'italic' },
  zoneRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#0a0a10',
    padding: 12, borderRadius: Radius.sm, marginBottom: 8,
    borderWidth: 1, borderColor: '#111'
  },
  zoneRowDone: { opacity: 0.5, borderColor: 'transparent', backgroundColor: '#050508' },
  zrEmoji: { fontSize: 20, marginRight: 12 },
  zrInfo: { flex: 1 },
  zrName: { fontSize: 13, fontWeight: '600', color: '#FFFFFF' },
  zrDist: { fontSize: 11, color: Colors.fg2, marginTop: 2 },
  checkIcon: { color: Colors.cyan, fontSize: 14, fontWeight: 'bold', marginLeft: 8 },
  demoPromptContainer: { flex: 1, padding: Spacing.xl, justifyContent: 'center', alignItems: 'center' },
  demoPromptText: { color: Colors.fg2, fontSize: 12, textAlign: 'center', lineHeight: 18 }
});