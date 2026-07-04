// screens/MapScreen.tsx
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  Dimensions, ActivityIndicator,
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
//import StreakBadge from '../components/StreakBadge';

const { height: SH } = Dimensions.get('window');
const MAP_HEIGHT = SH * 0.5;

export default function MapScreen({
  playerName = 'Explorer',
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
  const { zones, loading } = useNearbyZones(location);
  const exploration = useExploration();
  
  // FIXED: Destructured currentStreak exactly as required by your custom hook signatures
  const { currentStreak, recordVisit } = useStreak();
  const visitedToday = false; // Connect to your streak tracking completion flag if available

  const [selectedZone, setSelectedZone] = useState<EnrichedZone | null>(null);
  const [surgingZone, setSurgingZone] = useState<EnrichedZone | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [surgeOpen, setSurgeOpen] = useState(false);
  const [oliVisible, setOliVisible] = useState(false);
  
  const webViewRef = useRef<WebView>(null);

  useEffect(() => {
    if (exploration.state === 'claimed') {
      setOliVisible(true);
      onOliCollected?.(exploration.olisFound);
    }
  }, [exploration.state]);

  useEffect(() => {
    const surging = zones.find(z => z.isSurging);
    if (surging && !surgingZone) {
      setSurgingZone(surging);
      setSurgeOpen(true);
    }
  }, [zones]);

  // Synchronize GPS coordinate updates directly into the Leaflet map runtime loop
  useEffect(() => {
    if (location && webViewRef.current) {
      const dataPayload = {
        type: 'UPDATE_STATE',
        lat: location.lat,
        lng: location.lng,
        zones: exploration.isBetaDone ? zones.map(z => ({
          id: z.id,
          lat: z.lat,
          lng: z.lng,
          emoji: z.emoji,
          isCollected: collectedZoneIds.includes(z.id),
          rarity: z.rarity
        })) : [],
        floatingOli: exploration.floatingOli
      };
      webViewRef.current.postMessage(JSON.stringify(dataPayload));
    }
  }, [location?.lat, location?.lng, zones, exploration.floatingOli, exploration.isBetaDone]);

  const openZone = useCallback((zoneId: string) => {
    const zoneMatch = zones.find(z => z.id === zoneId);
    if (zoneMatch) {
      setSelectedZone(zoneMatch);
      setSheetOpen(true);
    }
  }, [zones]);

  // Listen for interactive element marker taps coming from Leaflet's thread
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

  const closestZone = sortedZones[0];
  const betaDone = exploration.isBetaDone;

  function handleExplorePress() {
    if (exploration.state === 'idle' || exploration.state === 'claimed') {
      exploration.startExplore();
    }
  }

  function handleOliContinue() {
    setOliVisible(false);
    setTimeout(() => exploration.startExplore(), 400);
  }

  function handleGoOutside() {
    setOliVisible(false);
    exploration.resetExplore();
  }

  // Pure CartoDB Dark Matter CSS/HTML stack injected directly into the native frame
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
      </style>
    </head>
    <body>
      <div id="map"></div>
      <script>
        var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([9.9252, 78.1198], 16);
        
        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
          maxZoom: 20
        }).addTo(map);

        var userMarker = L.circleMarker([0, 0], { radius: 7, color: '#ffffff', fillColor: '#00e8c8', fillOpacity: 1, weight: 2 }).addTo(map);
        var zoneLayerGroup = L.layerGroup().addTo(map);
        var oliMarker = null;
        var firstLock = true;

        window.addEventListener('message', function(e) {
          var payload = JSON.parse(e.data);
          if (payload.type === 'UPDATE_STATE') {
            var uLat = payload.lat;
            var uLng = payload.lng;
            
            userMarker.setLatLng([uLat, uLng]);
            if (firstLock) {
              map.setView([uLat, uLng], 16);
              firstLock = false;
            }

            zoneLayerGroup.clearLayers();

            payload.zones.forEach(function(zone) {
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
          {/* <StreakBadge streak={currentStreak} visitedToday={visitedToday} /> */}
          <View style={s.oliPill}>
            <Text style={s.oliStar}>✦</Text>
            <Text style={s.oliCount}>{exploration.olisFound} Oli</Text>
          </View>
        </View>
      </View>

      <View style={s.betaBanner}>
        <Text style={s.betaTag}>{betaDone ? 'EXPLORE' : 'BETA'}</Text>
        <Text style={s.betaText}>
          {betaDone
            ? 'Keep exploring your surroundings · Infinite Oli await'
            : `Walk toward the glowing Oli · ${exploration.olisFound}/${exploration.betaTarget} collected`}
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
            style={{ backgroundColor: '#0e0e1a', flex: 1 }}
          />
        ) : (
          <View style={s.mapLoading}>
            <ActivityIndicator color={Colors.gold} size="large" />
            <Text style={s.mapLoadingText}>Awaiting secure GPS satellite feed...</Text>
          </View>
        )}

        <View style={s.activeZonesBadge}>
          <Text style={s.activeZonesText}>
            {betaDone
              ? <Text style={{ color: Colors.cyan }}>
                  {collectedZoneIds.length}/{zones.length} zones visited
                </Text>
              : <Text style={{ color: Colors.gold }}>Walk to explore</Text>
            }
          </Text>
        </View>

        <LinearGradient
          colors={['transparent', Colors.black]}
          style={s.mapFade}
          pointerEvents="none"
        />

        {!betaDone && (
          <ExploreButton
            state={exploration.state}
            progress={exploration.progress}
            olisFound={exploration.olisFound}
            betaTarget={exploration.betaTarget}
            onPress={handleExplorePress}
          />
        )}
      </View>

      {betaDone && (
        <>
          <Text style={s.sectionLabel}>REAL MADURAI ZONES</Text>
          <ScrollView style={s.zoneList} showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 90 }}>
            {loading
              ? <ActivityIndicator color={Colors.gold} style={{ marginTop: 24 }} />
              : sortedZones.map(zone => {
                  const isCollected = collectedZoneIds.includes(zone.id);
                  const inRange = location && canCollect(
                    location.lat, location.lng, zone.lat, zone.lng
                  );
                  return (
                    <TouchableOpacity key={zone.id}
                      style={[s.zoneRow, isCollected && s.zoneRowDone]}
                      onPress={() => openZone(zone.id)}>
                      <Text style={s.zrEmoji}>{zone.emoji}</Text>
                      <View style={s.zrInfo}>
                        <Text style={s.zrName}>{zone.name}</Text>
                        <Text style={s.zrDist}>
                          {zone.distanceLabel}
                          {isCollected ? ' · Visited ✓' :
                           inRange ? ' · In range — tap to collect' : ' · Walk here to unlock'}
                        </Text>
                      </View>
                      {isCollected && <Text style={s.checkIcon}>✓</Text>}
                    </TouchableOpacity>
                  );
                })
            }
          </ScrollView>
        </>
      )}

      <ZoneSheet
        zone={selectedZone}
        userLocation={location}
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onCollect={handleRealZoneCollected}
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
        nearestZone={closestZone ? {
          name: closestZone.name,
          emoji: closestZone.emoji,
          rarity: closestZone.rarity,
          distanceLabel: closestZone.distanceLabel,
          description: closestZone.description,
        } : null}
        // FIXED: Removed JSX attribute duplications
        onContinue={handleOliContinue}
        onGoOutside={handleGoOutside}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.black },
  topBar: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
  },
  brand: { fontSize: 28, fontWeight: '900', color: Colors.gold, letterSpacing: 5 },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  oliPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.line,
    borderRadius: Radius.full, paddingVertical: 6, paddingHorizontal: 12,
  },
  oliStar:  { fontSize: 12, color: Colors.gold },
  oliCount: { fontSize: 12, color: Colors.gold, fontWeight: '600' },

  betaBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#f0c04010',
    borderBottomWidth: 1, borderBottomColor: '#f0c04025',
    paddingVertical: 8, paddingHorizontal: Spacing.md,
  },
  betaTag:  { fontSize: 9, color: Colors.gold, fontWeight: '800', letterSpacing: 2 },
  betaText: { fontSize: 11, color: Colors.fg2, flex: 1 },

  mapWrap: { height: MAP_HEIGHT, position: 'relative' },
  mapLoading: {
    flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.ink,
  },
  mapLoadingText: { color: Colors.fg2, marginTop: 12, fontSize: FontSize.sm },
  mapFade: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 60 },

  activeZonesBadge: {
    position: 'absolute', top: 14, left: 14,
    backgroundColor: '#0e0e16cc', borderRadius: Radius.full,
    paddingVertical: 6, paddingHorizontal: 12,
    borderWidth: 1, borderColor: '#ffffff0a',
    zIndex: 30,
  },
  activeZonesText: { color: Colors.fg2, fontSize: FontSize.xs },

  sectionLabel: {
    fontSize: FontSize.xs, color: Colors.fg3,
    letterSpacing: 3, paddingHorizontal: Spacing.md, paddingTop: Spacing.sm, paddingBottom: Spacing.sm,
  },
  zoneList: { flex: 1, paddingHorizontal: Spacing.md },
  zoneRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.line,
    borderRadius: Radius.md, padding: 14, marginBottom: 8,
  },
  zoneRowDone: { borderColor: '#00e8c830', backgroundColor: '#00e8c808' },
  zrEmoji:  { fontSize: 20, width: 28, textAlign: 'center' },
  zrInfo:   { flex: 1 },
  zrName:   { fontSize: FontSize.base, fontWeight: '500', color: Colors.fg },
  zrDist:   { fontSize: FontSize.xs, color: Colors.fg2, marginTop: 2 },
  checkIcon:{ fontSize: 16, color: Colors.cyan },
});