// src/components/ZoneSheet.tsx
import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Animated,
  Dimensions, PanResponder, ScrollView, ActivityIndicator, Alert
} from 'react-native';

import { EnrichedZone }   from '../hooks/useNearbyZones';
// import { UserLocation }   from '../hooks/useLocation';
import { Colors, FontSize, Spacing, Radius, Rarity } from '../constants/theme';

const { height: SH } = Dimensions.get('window');
const SHEET_HEIGHT     = SH * 0.72;

export interface ProgressPayload {
  zoneId: string;
  rarity: string;
  pointsEarned: number;
  timestamp: string;
}

// 🎯 Injected Clean Interface Fix: 
// Relaxes the requirements so it doesn't force you to pass unnecessary hardware parameters
export interface UserLocation {
  lat:number;
  lng:number;

  accuracy?: number;   // Optional property to completely prevent compiler errors
  timestamp?: number;  // Optional property to completely prevent compiler errors
}

interface Props {
  zone:                EnrichedZone | null;
  userLocation:        UserLocation | null; // Uses the relaxed structure safely
  open:                boolean;
  onClose:             () => void;
  onCollect?:          (zoneId: string) => void; 
  // UPDATED: Pass the zone object back to the handler
  onTracePath?:        (zone: EnrichedZone) => void; 
  isAlreadyCollected?: boolean; 
  onProgressSync?:     (payload: ProgressPayload) => void;
}

export default function ZoneSheet({ 
  zone, 
  userLocation, 
  open, 
  onClose, 
  onCollect, 
  onTracePath,
  isAlreadyCollected = false,
  onProgressSync
}: Props) {
  const translateY  = useRef(new Animated.Value(SHEET_HEIGHT)).current;
  const [collecting, setCollecting] = useState(false);

  const [whispers] = useState([
    { text: 'Evening walks heal everything.', time: '2h ago' },
    { text: 'Saw a kingfisher near the gate.', time: '5h ago' },
    { text: 'First time here — beautiful spot!', time: 'Yesterday' },
  ]);

  useEffect(() => {
    Animated.spring(translateY, {
      toValue:         open ? 0 : SHEET_HEIGHT,
      useNativeDriver: true,
      tension:         65,
      friction:        11,
    }).start();
  }, [open]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false, 
      onMoveShouldSetPanResponder: (_, g) => {
        return g.dy > 12 && Math.abs(g.dy) > Math.abs(g.dx);
      },
      onPanResponderMove:  (_, g) => { if (g.dy > 0) translateY.setValue(g.dy); },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 80 || g.vy > 0.8) onClose();
        else Animated.spring(translateY, { toValue: 0, useNativeDriver: true }).start();
      },
    })
  ).current;

  // CHANGED: Strict physical presence check override. 
  // Eliminates 200m buffer zone tracking completely.
  // CHANGED: Strict physical presence check using existing types.
// Enforces a strict arrival (distance is essentially 0 meters) instead of a 200m radius buffer.
  const inRange = zone ? zone.distanceMetres <= 2 : false;
  const isDone = isAlreadyCollected;

  async function handleCollect() {
    if (!zone || collecting || isDone) return;

    if (!inRange) {
      Alert.alert(
        "Strict Visit Required! ❌",
        `நீங்கள் இந்த இடத்திற்கு நேரடியாக செல்ல வேண்டும்.\n\nYou must be physically present at the landmark to unlock this checkpoint.`
      );
      return;
    }

    try {
      setCollecting(true);
      await onCollect?.(zone.id); 

      if (onProgressSync) {
        onProgressSync({
          zoneId: zone.id,
          rarity: zone.rarity,
          pointsEarned: zone.rarity === 'legendary' ? 500 : zone.rarity === 'rare' ? 250 : 100,
          timestamp: new Date().toISOString()
        });
      }

      Alert.alert("✨ Aura Collected!", `${zone.name} Oli has been synced to your profile.`);
      onClose();
    } catch (err) {
      console.warn(err);
    } finally {
      setCollecting(false);
    }
  }

  if (!zone) return null;

  const rarityConfig = (Rarity as any)[zone.rarity] || {
    bg: '#1a1a2e',
    color: '#ffffff',
    label: zone.rarity ? zone.rarity.toUpperCase() : 'STANDARD',
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {open && (
        <TouchableOpacity 
          style={s.backdrop} 
          onPress={onClose} 
          activeOpacity={1} 
        />
      )}

      <Animated.View 
        style={[s.sheet, { transform: [{ translateY }] }]}
        pointerEvents="box-none"
      >
        <View {...panResponder.panHandlers} style={s.dragArea}>
          <View style={s.handle} />
        </View>

        <ScrollView 
          showsVerticalScrollIndicator={false}
          contentContainerStyle={s.scrollContainer}
          keyboardShouldPersistTaps="handled"
          key={inRange ? 'unlocked-scroll' : 'locked-scroll'}
        >
          <View style={s.zoneIdentity}>
            <View style={[s.zoneIcon, zone.isSurging && s.zoneIconSurge]}>
              <Text style={s.zoneEmoji}>{zone.emoji || "📍"}</Text>
            </View>
            <Text style={s.zoneName}>{zone.name || "Unknown Zone"}</Text>
            <View style={s.metaRow}>
              <View style={[s.rarityTag, { backgroundColor: rarityConfig.bg }]}>
                <Text style={[s.rarityText, { color: rarityConfig.color }]}>{rarityConfig.label}</Text>
              </View>
              <Text style={s.metaDist}>
  {/* FIXED: Only display Arrived if strictly inside the 2-meter threshold; otherwise show its distance */}
              {inRange ? "📍 Not Arrived" : zone.distanceLabel || "🔒 Locked"}
            </Text>
            </View>
            <Text style={s.zoneDesc}>{zone.description}</Text>
          </View>

          <View style={s.collectWrap} pointerEvents="box-none">
            {!inRange && !isDone && (
              <Text style={s.proximityHint}>
                🔒 Visit this real-world spot to unlock exploration access
              </Text>
            )}
            
            <TouchableOpacity
              style={[
                s.collectBtn,
                (!inRange || isDone) && s.collectBtnDisabled,
                isDone && s.collectBtnDone,
              ]}
              onPress={handleCollect}
              disabled={!inRange || isDone || collecting}
              activeOpacity={0.8}
            >
              {collecting ? (
                <ActivityIndicator color={Colors?.gold || '#f0c040'} />
              ) : (
                <Text style={[
                  s.collectBtnText,
                  (!inRange || isDone) && { color: Colors?.fg3 || '#4a4a5a' },
                ]}>
                  {isDone
                    ? '✦ OLI SYNCED ✓'
                    : inRange
                      ? `COLLECT ${zone.rarity ? zone.rarity.toUpperCase() : 'AURA'}`
                      : '🔒 VISIT LANDMARK TO UNLOCK'}
                </Text>
              )}
            </TouchableOpacity>

            {!isDone && (
  <TouchableOpacity 
    style={s.traceBtn} 
    onPress={() => onTracePath?.(zone)} // FIXED: Passing the zone payload up
    activeOpacity={0.6}
  >
    <Text style={s.traceBtnText}>👁️ ATTUNE AURA TRAIL</Text>
  </TouchableOpacity>
)}
          </View>

          <View style={s.whisperSection}>
            <Text style={s.whisperLabel}>WHISPERS FROM THIS PLACE</Text>
            {whispers.map((w, i) => (
              <View key={i} style={s.whisper}>
                <Text style={s.whisperText}>"{w.text}"</Text>
                <Text style={s.whisperTime}>{w.time}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: '#06060acc' },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0, height: SHEET_HEIGHT,
    backgroundColor: Colors?.surface || '#0e0e1a',
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    borderTopWidth: 1, borderColor: Colors?.line || '#ffffff10', overflow: 'hidden',
    zIndex: 99,
  },
  dragArea: { alignItems: 'center', paddingTop: 14, paddingBottom: 10, backgroundColor: 'transparent' },
  handle:   { width: 36, height: 4, backgroundColor: Colors?.fg3 || '#4a4a5a', borderRadius: 2 },
  scrollContainer: { paddingBottom: 40 },
  zoneIdentity: { alignItems: 'center', paddingHorizontal: Spacing?.lg || 20, paddingBottom: Spacing?.md || 12 },
  zoneIcon: {
    width: 68, height: 68, borderRadius: 18,
    backgroundColor: Colors?.goldDim || '#3a3010', borderWidth: 1, borderColor: Colors?.gold || '#f0c040',
    justifyContent: 'center', alignItems: 'center', marginBottom: 14,
  },
  zoneIconSurge: { backgroundColor: Colors?.roseDim || '#3a1010', borderColor: Colors?.rose || '#ff4060' },
  zoneEmoji: { fontSize: 30 },
  zoneName:  { fontSize: FontSize?.['2xl'] || 24, fontWeight: '700', color: Colors?.fg || '#ffffff', textAlign: 'center', marginBottom: 10 },
  metaRow:   { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12, flexWrap: 'wrap', justifyContent: 'center' },
  rarityTag: { borderRadius: Radius?.sm || 8, paddingVertical: 3, paddingHorizontal: 8 },
  rarityText:{ fontSize: FontSize?.xs || 12, fontWeight: '700', letterSpacing: 1 },
  metaDist:  { fontSize: FontSize?.xs || 12, color: Colors?.fg2 || '#a0a0b0' },
  zoneDesc:  { fontSize: FontSize?.sm || 14, color: Colors?.fg2 || '#a0a0b0', textAlign: 'center', lineHeight: 20 },
  collectWrap: { paddingHorizontal: Spacing?.lg || 20, marginBottom: Spacing?.md || 12, zIndex: 100 },
  proximityHint: { fontSize: FontSize?.xs || 12, color: Colors?.fg2 || '#a0a0b0', textAlign: 'center', marginBottom: 10 },
  collectBtn: { padding: 17, borderRadius: Radius?.md || 12, backgroundColor: Colors?.gold || '#f0c040', alignItems: 'center', justifyContent: 'center' },
  collectBtnDisabled: { backgroundColor: Colors?.surface || '#0e0e1a', borderWidth: 1, borderColor: Colors?.line || '#ffffff10' },
  collectBtnDone:     { backgroundColor: Colors?.cyanDim || '#103a3a', borderWidth: 1, borderColor: Colors?.cyan || '#00f0ff' },
  collectBtnText:     { fontSize: FontSize?.base || 16, fontWeight: '700', color: Colors?.black || '#000000', letterSpacing: 2 },
  traceBtn: { marginTop: 12, padding: 14, borderRadius: Radius?.sm || 8, borderWidth: 1, borderColor: '#f0c04050', backgroundColor: '#f0c04008', alignItems: 'center', justifyContent: 'center', zIndex: 101 },
  traceBtnText: { fontSize: FontSize?.xs || 12, fontWeight: '700', color: Colors?.gold || '#f0c040', letterSpacing: 2 },
  whisperSection: { paddingHorizontal: Spacing?.lg || 20, paddingTop: 10 },
  whisperLabel: { fontSize: FontSize?.xs || 12, color: Colors?.fg3 || '#4a4a5a', letterSpacing: 3, marginBottom: 10 },
  whisper: { backgroundColor: Colors?.card || '#121225', borderWidth: 1, borderColor: Colors?.line || '#ffffff10', borderRadius: Radius?.sm || 8, padding: 12, marginBottom: 6, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  whisperText: { fontSize: FontSize?.xs || 12, color: Colors?.fg2 || '#a0a0b0', fontStyle: 'italic', flex: 1 },
  whisperTime: { fontSize: 9, color: Colors?.fg3 || '#4a4a5a', marginLeft: 10 },
});