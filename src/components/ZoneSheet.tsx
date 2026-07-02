// components/ZoneSheet.tsx
// Bottom sheet for zone detail, proximity-gated collect, whispers.
// Now fires onCollect(zoneId) for streak tracking on real collection.

import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Animated,
  Dimensions, PanResponder, ScrollView,
} from 'react-native';

import { EnrichedZone }   from '../hooks/useNearbyZones';
import { UserLocation }   from '../hooks/useLocation';
import { canCollect }     from '../constants/zones';
import { Colors, FontSize, Spacing, Radius, Rarity } from '../constants/theme';

const { height: SH } = Dimensions.get('window');
const SHEET_HEIGHT    = SH * 0.72;

interface Props {
  zone:         EnrichedZone | null;
  userLocation: UserLocation | null;
  open:         boolean;
  onClose:      () => void;
  onCollect?:   (zoneId: string) => void; // fired on successful real collection
}

export default function ZoneSheet({ zone, userLocation, open, onClose, onCollect }: Props) {
  const translateY  = useRef(new Animated.Value(SHEET_HEIGHT)).current;
  const [collected, setCollected]   = useState(false);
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
    if (!open) setCollected(false);
  }, [open]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 10 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove:  (_, g) => { if (g.dy > 0) translateY.setValue(g.dy); },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 80 || g.vy > 0.8) onClose();
        else Animated.spring(translateY, { toValue: 0, useNativeDriver: true }).start();
      },
    })
  ).current;

  const inRange = zone && userLocation
    ? canCollect(userLocation.lat, userLocation.lng, zone.lat, zone.lng)
    : false;

  async function handleCollect() {
    if (!zone || collecting || collected || !inRange) return;
    setCollecting(true);

    // Simulate collection — replace with Firebase collectAura() when ready
    await new Promise(r => setTimeout(r, 600));

    setCollected(true);
    setCollecting(false);
    onCollect?.(zone.id); // fires streak + zone-visited tracking
  }

  if (!zone) return null;

  const rarity = Rarity[zone.rarity];

  return (
    <>
      {open && (
        <TouchableOpacity style={s.backdrop} onPress={onClose} activeOpacity={1} />
      )}

      <Animated.View style={[s.sheet, { transform: [{ translateY }] }]}>
        <View {...panResponder.panHandlers} style={s.dragArea}>
          <View style={s.handle} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={s.zoneIdentity}>
            <View style={[s.zoneIcon, zone.isSurging && s.zoneIconSurge]}>
              <Text style={s.zoneEmoji}>{zone.emoji}</Text>
            </View>
            <Text style={s.zoneName}>{zone.name}</Text>
            <View style={s.metaRow}>
              <View style={[s.rarityTag, { backgroundColor: rarity.bg }]}>
                <Text style={[s.rarityText, { color: rarity.color }]}>{rarity.label}</Text>
              </View>
              <Text style={s.metaDist}>{zone.distanceLabel} away</Text>
            </View>
            <Text style={s.zoneDesc}>{zone.description}</Text>
          </View>

          <View style={s.collectWrap}>
            {!inRange && !collected && (
              <Text style={s.proximityHint}>
                Walk within 200m to collect this Aura
              </Text>
            )}
            <TouchableOpacity
              style={[
                s.collectBtn,
                (!inRange || collected) && s.collectBtnDisabled,
                collected && s.collectBtnDone,
              ]}
              onPress={handleCollect}
              disabled={!inRange || collected || collecting}
            >
              <Text style={[
                s.collectBtnText,
                (!inRange || collected) && { color: Colors.fg2 },
              ]}>
                {collected
                  ? '✦ Aura Collected!'
                  : collecting
                  ? 'Collecting…'
                  : `Collect ${zone.auraName}`}
              </Text>
            </TouchableOpacity>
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
    </>
  );
}

const s = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: '#06060acc' },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0, height: SHEET_HEIGHT,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    borderTopWidth: 1, borderColor: Colors.line, overflow: 'hidden',
  },
  dragArea: { alignItems: 'center', paddingTop: 14, paddingBottom: 6 },
  handle:   { width: 36, height: 4, backgroundColor: Colors.fg3, borderRadius: 2 },

  zoneIdentity: { alignItems: 'center', paddingHorizontal: Spacing.lg, paddingBottom: Spacing.md },
  zoneIcon: {
    width: 68, height: 68, borderRadius: 18,
    backgroundColor: Colors.goldDim, borderWidth: 1, borderColor: Colors.gold,
    justifyContent: 'center', alignItems: 'center', marginBottom: 14,
  },
  zoneIconSurge: { backgroundColor: Colors.roseDim, borderColor: Colors.rose },
  zoneEmoji: { fontSize: 30 },
  zoneName:  { fontSize: FontSize['2xl'], fontWeight: '700', color: Colors.fg, textAlign: 'center', marginBottom: 10 },
  metaRow:   { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12, flexWrap: 'wrap', justifyContent: 'center' },
  rarityTag: { borderRadius: Radius.sm, paddingVertical: 3, paddingHorizontal: 8 },
  rarityText:{ fontSize: FontSize.xs, fontWeight: '700', letterSpacing: 1 },
  metaDist:  { fontSize: FontSize.xs, color: Colors.fg2 },
  zoneDesc:  { fontSize: FontSize.sm, color: Colors.fg2, textAlign: 'center', lineHeight: 20 },

  collectWrap: { paddingHorizontal: Spacing.lg, marginBottom: Spacing.md },
  proximityHint: { fontSize: FontSize.xs, color: Colors.fg2, textAlign: 'center', marginBottom: 10 },
  collectBtn: { padding: 17, borderRadius: Radius.md, backgroundColor: Colors.gold, alignItems: 'center' },
  collectBtnDisabled: { backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.line },
  collectBtnDone:     { backgroundColor: Colors.cyanDim, borderWidth: 1, borderColor: Colors.cyan },
  collectBtnText:     { fontSize: FontSize.base, fontWeight: '700', color: Colors.black, letterSpacing: 2 },

  whisperSection: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl },
  whisperLabel: { fontSize: FontSize.xs, color: Colors.fg3, letterSpacing: 3, marginBottom: 10 },
  whisper: {
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.line,
    borderRadius: Radius.sm, padding: 12, marginBottom: 6,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  whisperText: { fontSize: FontSize.xs, color: Colors.fg2, fontStyle: 'italic', flex: 1 },
  whisperTime: { fontSize: 9, color: Colors.fg3, marginLeft: 10 },
});