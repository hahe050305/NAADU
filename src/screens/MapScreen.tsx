// screens/MapScreen.tsx
// Infinite exploration after beta. Real zones only unlock on actual visit.
// Floating Oli synced to confirmed GPS — no premature display.

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  Dimensions, ActivityIndicator,
} from 'react-native';
import LocalMapView, { LocalMapViewHandle } from '../components/LocalMapView';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';

import { useLocation }        from '../hooks/useLocation';
import { useNearbyZones }     from '../hooks/useNearbyZones';
import { useExploration }     from '../hooks/useExploration';
import { useStreak }          from '../hooks/useStreak';
import { canCollect, COLLECT_RADIUS_METRES } from '../constants/zones';
import { Colors, FontSize, Spacing, Radius } from '../constants/theme';
import { EnrichedZone }       from '../hooks/useNearbyZones';
import ZoneSheet              from '../components/ZoneSheet';
import { SurgeModal }         from '../components/SurgeModal';
import ExploreButton          from '../components/ExploreButton';
import OliClaimedScreen       from '../components/OliClaimedScreen';
const { height: SH } = Dimensions.get('window');

function FloatingOliMarker({ lat, lng }: { lat: number; lng: number }) {
  return (
    <LocalMapView.Marker
      coordinate={{ latitude: lat, longitude: lng }}
      anchor={{ x: 0.5, y: 0.5 }}
    >
      <View style={fm.wrap}>
        <View style={fm.outerRing} />
        <View style={fm.innerRing} />
        <View style={fm.core}>
          <Text style={fm.icon}>✦</Text>
        </View>
        <View style={fm.label}>
          <Text style={fm.labelText}>OLI</Text>
        </View>
      </View>
    </LocalMapView.Marker>
  );
}

const fm = StyleSheet.create({
  wrap: { alignItems: 'center' },
  outerRing: {
    position: 'absolute', width: 48, height: 48, borderRadius: 24,
    borderWidth: 1, borderColor: '#f0c04040', top: -8,
  },
  innerRing: {
    position: 'absolute', width: 34, height: 34, borderRadius: 17,
    borderWidth: 1, borderColor: '#f0c04070', top: -1,
  },
  core: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: '#f0c040',
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#f0c040', shadowOpacity: 0.9, shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 }, elevation: 8,
  },
  icon:  { fontSize: 14, color: '#06060a', fontWeight: '900' },
  label: {
    backgroundColor: '#f0c040', borderRadius: 4,
    paddingHorizontal: 6, paddingVertical: 2, marginTop: 3,
  },
  labelText: { fontSize: 8, fontWeight: '900', color: '#06060a', letterSpacing: 1 },
});

interface MapScreenProps {
  playerName?:        string;
  collectedZoneIds?:  string[];
  onOliCollected?:    (totalOli: number) => void;
  onZoneVisited?:     (zoneId: string) => void;
}

export default function MapScreen({
  playerName = 'Explorer',
  collectedZoneIds = [],
  onOliCollected,
  onZoneVisited,
}: MapScreenProps) {
  const { location }                          = useLocation();
  const { zones, loading }                    = useNearbyZones(location);
  const exploration                           = useExploration();
  const streakData = useStreak();
  const [selectedZone, setSelectedZone]       = useState<EnrichedZone | null>(null);
  const [surgingZone,  setSurgingZone]        = useState<EnrichedZone | null>(null);
  const [sheetOpen,    setSheetOpen]          = useState(false);
  const [surgeOpen,    setSurgeOpen]          = useState(false);
  const [oliVisible,   setOliVisible]         = useState(false);
  const mapRef = useRef<LocalMapViewHandle>(null);

  useEffect(() => {
    if (exploration.state === 'claimed') {
      setOliVisible(true);
      onOliCollected?.(exploration.olisFound);
    }
  }, [exploration.state]);

  useEffect(() => {
    if (location && mapRef.current) {
      mapRef.current.animateToRegion({
        latitude:      location.lat,
        longitude:     location.lng,
        latitudeDelta:  0.006,
        longitudeDelta: 0.006,
      }, 800);
    }
  }, [location?.lat, location?.lng]);

  useEffect(() => {
    const surging = zones.find(z => z.isSurging);
    if (surging && !surgingZone) {
      setSurgingZone(surging);
      setSurgeOpen(true);
    }
  }, [zones]);

  // Zoom to show user + Oli together — only after Oli confirmed
  useEffect(() => {
    if (exploration.floatingOli && location && mapRef.current) {
      const midLat = (location.lat + exploration.floatingOli.lat) / 2;
      const midLng = (location.lng + exploration.floatingOli.lng) / 2;
      mapRef.current.animateToRegion({
        latitude:      midLat,
        longitude:     midLng,
        latitudeDelta:  0.001,
        longitudeDelta: 0.001,
      }, 600);
    }
  }, [exploration.floatingOli?.id]);

  const openZone = useCallback((zone: EnrichedZone) => {
    // Lock zone collect until real GPS proximity confirmed
    setSelectedZone(zone);
    setSheetOpen(true);
  }, []);

  // Called by ZoneSheet when user successfully collects a REAL zone's Oli
  const handleRealZoneCollected = useCallback((zoneId: string) => {
    onZoneVisited?.(zoneId);
    streakData.recordVisit();
  }, [onZoneVisited, streakData]);

  const sortedZones = [...zones].sort((a, b) => {
    if (a.isSurging && !b.isSurging) return -1;
    if (!a.isSurging && b.isSurging) return 1;
    return a.distanceMetres - b.distanceMetres;
  });

  const closestZone = sortedZones[0];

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
    mapRef.current?.animateToRegion({
      latitude:      9.9252,
      longitude:     78.1198,
      latitudeDelta:  0.12,
      longitudeDelta: 0.12,
    }, 1000);
  }

  const betaDone = exploration.isBetaDone;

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
          <LocalMapView
            ref={mapRef}
            style={s.map}
            showsUserLocation={true}
            userLocation={location}
            initialRegion={{
              latitude:      location.lat,
              longitude:     location.lng,
              latitudeDelta:  0.006,
              longitudeDelta: 0.006,
            }}
          >
            {/* Floating Oli — only renders when confirmed by GPS */}
            {exploration.floatingOli && (
              <FloatingOliMarker
                lat={exploration.floatingOli.lat}
                lng={exploration.floatingOli.lng}
              />
            )}

            {/* Real zones — shown once beta complete, locked until visited */}
            {betaDone && zones.map(zone => {
              const isCollected = collectedZoneIds.includes(zone.id);
              return (
                <React.Fragment key={zone.id}>
                  <LocalMapView.Circle
                    center={{ latitude: zone.lat, longitude: zone.lng }}
                    radius={COLLECT_RADIUS_METRES}
                    fillColor={isCollected ? '#00e8c808' : '#f0c04008'}
                    strokeColor={isCollected ? '#00e8c830' : '#f0c04030'}
                    strokeWidth={1}
                  />
                  <LocalMapView.Marker
                    coordinate={{ latitude: zone.lat, longitude: zone.lng }}
                    onPress={() => openZone(zone)}
                  >
                    <View style={[
                      s.marker,
                      isCollected && s.markerCollected,
                      zone.rarity === 'legendary' && !isCollected && s.markerLegendary,
                    ]}>
                      <Text style={s.markerEmoji}>{zone.emoji}</Text>
                      {isCollected && (
                        <View style={s.markerCheck}>
                          <Text style={s.markerCheckText}>✓</Text>
                        </View>
                      )}
                    </View>
                  </LocalMapView.Marker>
                </React.Fragment>
              );
            })}
          </LocalMapView>
        ) : (
          <View style={s.mapLoading}>
            <ActivityIndicator color={Colors.gold} size="large" />
            <Text style={s.mapLoadingText}>Getting your location...</Text>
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

        {/* Explore button — ONLY during 5-Oli beta tutorial. Hidden after. */}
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

      {/* Real zone list — only after beta, locked status shown */}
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
                      onPress={() => openZone(zone)}>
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
        onGo={() => { setSurgeOpen(false); if (surgingZone) openZone(surgingZone); }}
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

  mapWrap: { height: SH * 0.5, position: 'relative' },
  map:     { flex: 1 },
  mapLoading: {
    flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.ink,
  },
  mapLoadingText: { color: Colors.fg2, marginTop: 12, fontSize: FontSize.sm },
  mapFade: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 60 },

  marker: {
    width: 38, height: 38, borderRadius: 10,
    backgroundColor: '#1c1c2a', borderWidth: 1, borderColor: '#f0c04040',
    justifyContent: 'center', alignItems: 'center',
  },
  markerCollected: { borderColor: Colors.cyan, backgroundColor: '#00e8c815' },
  markerLegendary: { borderColor: Colors.gold },
  markerEmoji:     { fontSize: 18 },
  markerCheck: {
    position: 'absolute', top: -6, right: -6,
    backgroundColor: Colors.cyan, borderRadius: 8,
    width: 16, height: 16, justifyContent: 'center', alignItems: 'center',
  },
  markerCheckText: { color: Colors.black, fontSize: 10, fontWeight: '900' },

  activeZonesBadge: {
    position: 'absolute', top: 14, left: 14,
    backgroundColor: '#0e0e16cc', borderRadius: Radius.full,
    paddingVertical: 6, paddingHorizontal: 12,
    borderWidth: 1, borderColor: '#ffffff0a',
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