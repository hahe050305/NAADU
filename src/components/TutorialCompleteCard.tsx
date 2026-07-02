// components/TutorialCompleteCard.tsx
// Replaces the static "Tutorial Complete" message with a tempting,
// specific, urgent call to go outside.
// Shows: nearest real zone + 24hr double-reward countdown + rank hook.

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors, FontSize, Spacing, Radius } from '../constants/theme';
import { EnrichedZone } from '../hooks/useNearbyZones';

interface Props {
  nearestZone: EnrichedZone | null;
  onGoOutside: () => void;
}

// 24hr countdown from first time this screen is shown
function useCountdown(durationSeconds: number) {
  const [remaining, setRemaining] = useState(durationSeconds);
  useEffect(() => {
    const t = setInterval(() => {
      setRemaining(r => Math.max(0, r - 1));
    }, 1000);
    return () => clearInterval(t);
  }, []);
  const h = Math.floor(remaining / 3600);
  const m = Math.floor((remaining % 3600) / 60);
  const sec = remaining % 60;
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
}

export default function TutorialCompleteCard({ nearestZone, onGoOutside }: Props) {
  const countdown = useCountdown(24 * 60 * 60); // 24 hours

  return (
    <View style={s.wrap}>

      {/* Nearest zone preview — specific and visual */}
      {nearestZone && (
        <View style={s.zoneCard}>
          <Text style={s.zoneLabel}>NEAREST REAL ZONE · {nearestZone.distanceLabel}</Text>
          <View style={s.zoneRow}>
            <View style={s.zoneIcon}>
              <Text style={s.zoneEmoji}>{nearestZone.emoji}</Text>
            </View>
            <View style={s.zoneInfo}>
              <Text style={s.zoneName}>{nearestZone.name}</Text>
              <Text style={[
                s.zoneRarity,
                nearestZone.rarity === 'legendary' && { color: Colors.gold },
              ]}>
                {nearestZone.rarity.toUpperCase()} · {nearestZone.auraName}
              </Text>
            </View>
          </View>
          <Text style={s.zoneDesc}>{nearestZone.description}</Text>
        </View>
      )}

      {/* Double reward countdown */}
      <View style={s.bonusCard}>
        <Text style={s.bonusLabel}>FIRST OUTDOOR OLI BONUS</Text>
        <Text style={s.bonusTitle}>Worth DOUBLE if collected within</Text>
        <Text style={s.countdown}>{countdown}</Text>
      </View>

      {/* Rank hook */}
      <View style={s.rankCard}>
        <Text style={s.rankText}>
          You're <Text style={{ color: Colors.gold, fontWeight: '800' }}>rank #1</Text> right now.
          Your first real Oli locks in your spot at the top.
        </Text>
      </View>

      <TouchableOpacity style={s.btnGold} onPress={onGoOutside}>
        <Text style={s.btnGoldText}>
          {nearestZone ? `WALK TO ${nearestZone.name.split(' ')[0].toUpperCase()}` : 'EXPLORE MADURAI NOW'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { width: '100%' },

  zoneCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1, borderColor: '#f0c04030',
    borderRadius: Radius.lg, padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  zoneLabel: {
    fontSize: 9, color: Colors.gold, letterSpacing: 2, marginBottom: 10,
  },
  zoneRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  zoneIcon: {
    width: 44, height: 44, borderRadius: 12,
    backgroundColor: Colors.goldDim, borderWidth: 1, borderColor: Colors.gold,
    justifyContent: 'center', alignItems: 'center',
  },
  zoneEmoji: { fontSize: 20 },
  zoneInfo: { flex: 1 },
  zoneName: { fontSize: FontSize.base, fontWeight: '700', color: Colors.fg },
  zoneRarity: { fontSize: 10, color: Colors.fg2, marginTop: 2, letterSpacing: 0.5 },
  zoneDesc: { fontSize: FontSize.xs, color: Colors.fg2, lineHeight: 18 },

  bonusCard: {
    backgroundColor: '#ff446610',
    borderWidth: 1, borderColor: '#ff446630',
    borderRadius: Radius.lg, padding: Spacing.md,
    marginBottom: Spacing.md, alignItems: 'center',
  },
  bonusLabel: {
    fontSize: 9, color: Colors.rose, letterSpacing: 2, marginBottom: 6,
  },
  bonusTitle: { fontSize: FontSize.xs, color: Colors.fg2, marginBottom: 8 },
  countdown: {
    fontSize: 28, fontWeight: '900', color: Colors.rose,
    letterSpacing: 2, fontVariant: ['tabular-nums'],
  },

  rankCard: {
    backgroundColor: Colors.card,
    borderRadius: Radius.md, padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  rankText: {
    fontSize: FontSize.xs, color: Colors.fg2, lineHeight: 18, textAlign: 'center',
  },

  btnGold: {
    backgroundColor: Colors.gold, borderRadius: Radius.md,
    paddingVertical: 16, paddingHorizontal: 24,
    alignItems: 'center', width: '100%',
  },
  btnGoldText: {
    fontSize: FontSize.sm, fontWeight: '800',
    color: Colors.black, letterSpacing: 1.5,
  },
});
