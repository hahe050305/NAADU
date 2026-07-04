// screens/CollectionScreen.tsx
import React from 'react';
import { View, Text, StyleSheet, ScrollView, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, FontSize, Spacing, Radius } from '../constants/theme';
import { MADURAI_ZONES } from '../constants/zones';

const { width: SW } = Dimensions.get('window');
const CARD_WIDTH = (SW - 48) / 2;

const RARITY_COLORS = {
  common:    { text: Colors.fg3,  bg: '#ffffff08' },
  rare:      { text: Colors.cyan, bg: '#00e8c815' },
  legendary: { text: Colors.gold, bg: '#f0c04015' },
};

interface Props {
  collectedZoneIds?: string[];
  activeZones?: any[];
}

export default function CollectionScreen({ 
  collectedZoneIds = [],
  activeZones = MADURAI_ZONES 
}: Props) {
  const collected = activeZones.filter(z => collectedZoneIds.includes(z.id));
  const locked    = activeZones.filter(z => !collectedZoneIds.includes(z.id));
  const total     = collected.length;

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <Text style={s.title}>Your Oli</Text>
        <Text style={s.sub}>
          {total === 0
            ? 'Visit real places nearby to collect Oli'
            : `${total} zone${total > 1 ? 's' : ''} visited · ${total} Oli collected`}
        </Text>
      </View>

      <View style={s.statsRow}>
        <View style={s.statCard}>
          <Text style={[s.statVal, { color: Colors.gold }]}>{total}</Text>
          <Text style={s.statLbl}>Collected</Text>
        </View>
        <View style={s.statCard}>
          <Text style={[s.statVal, { color: Colors.cyan }]}>
            {collected.filter(z => z.rarity === 'rare').length}
          </Text>
          <Text style={s.statLbl}>Rare</Text>
        </View>
        <View style={s.statCard}>
          {/* SYNCED: Layout now correctly targets Colors.gold for Legendary status indicators */}
          <Text style={[s.statVal, { color: Colors.gold }]}>
            {collected.filter(z => z.rarity === 'legendary').length}
          </Text>
          <Text style={s.statLbl}>Legendary</Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        {total === 0 && (
          <View style={s.emptyWrap}>
            <Text style={s.emptyIcon}>✦</Text>
            <Text style={s.emptyTitle}>No Oli collected yet</Text>
            <Text style={s.emptyBody}>
              Complete the home exploration first.{'\n'}
              Then visit real landmarks nearby to collect their Oli.
            </Text>
            
            <View style={s.hintZones}>
              {activeZones.slice(0, 3).map(z => (
                <View key={z.id} style={s.hintZone}>
                  <Text style={s.hintEmoji}>{z.emoji || "📍"}</Text>
                  <Text style={s.hintName}>{z.name}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {collected.length > 0 && (
          <>
            <Text style={s.sectionLabel}>COLLECTED</Text>
            <View style={s.grid}>
              {collected.map(zone => {
                const rc = (RARITY_COLORS as any)[zone.rarity] || RARITY_COLORS.common;
                return (
                  <View key={zone.id} style={s.card}>
                    <View style={[s.rarityTag, { backgroundColor: rc.bg }]}>
                      <Text style={[s.rarityText, { color: rc.text }]}>
                        {zone.rarity ? zone.rarity.toUpperCase() : 'COMMON'}
                      </Text>
                    </View>
                    <Text style={s.cardEmoji}>{zone.emoji || "📍"}</Text>
                    {/* SYNCED: Text displays match standard naming protocols across views */}
                    <Text style={s.cardName}>{zone.name || 'Unknown Zone'}</Text>
                    <Text style={s.cardPlace}>{zone.auraName || 'Aura Source'}</Text>
                    <Text style={s.cardStatus}>✦ Collected</Text>
                  </View>
                );
              })}
            </View>
          </>
        )}

        {locked.length > 0 && (
          <>
            <Text style={s.sectionLabel}>UNDISCOVERED — {locked.length} remaining</Text>
            <View style={s.grid}>
              {locked.map(zone => (
                <View key={zone.id} style={[s.card, s.cardLocked]}>
                  <View style={[s.rarityTag, { backgroundColor: '#ffffff05' }]}>
                    <Text style={[s.rarityText, { color: Colors.fg3 }]}>
                      {zone.rarity ? zone.rarity.toUpperCase() : 'COMMON'}
                    </Text>
                  </View>
                  <Text style={[s.cardEmoji, { opacity: 0.15 }]}>{zone.emoji || "📍"}</Text>
                  <Text style={[s.cardName, { color: Colors.fg3 }]}>???</Text>
                  <Text style={[s.cardPlace, { color: Colors.fg3 }]}>
                    Must arrive at location to sync
                  </Text>
                  <Text style={s.cardStatus}>Locked</Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: Colors.black },
  header: { padding: Spacing.md, paddingTop: Spacing.lg },
  title:  { fontSize: 32, fontWeight: '900', color: Colors.gold, letterSpacing: 3 },
  sub:    { fontSize: FontSize.xs, color: Colors.fg2, marginTop: 4 },
  statsRow: { flexDirection: 'row', gap: 8, paddingHorizontal: Spacing.md, marginBottom: Spacing.md },
  statCard: { flex: 1, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.line, borderRadius: Radius.md, padding: 12, alignItems: 'center' },
  statVal: { fontSize: 28, fontWeight: '900' },
  statLbl: { fontSize: 9, color: Colors.fg3, letterSpacing: 1, marginTop: 2 },
  emptyWrap: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: Spacing.lg },
  emptyIcon:  { fontSize: 40, color: Colors.gold, marginBottom: 16 },
  emptyTitle: { fontSize: FontSize.lg, fontWeight: '700', color: Colors.fg, marginBottom: 8 },
  emptyBody:  { fontSize: FontSize.sm, color: Colors.fg2, textAlign: 'center', lineHeight: 22, marginBottom: 24 },
  hintZones:  { gap: 8, width: '100%' },
  hintZone: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.line, borderRadius: Radius.md, padding: 12 },
  hintEmoji: { fontSize: 20 },
  hintName:  { fontSize: FontSize.sm, color: Colors.fg2 },
  sectionLabel: { fontSize: FontSize.xs, color: Colors.fg3, letterSpacing: 3, paddingHorizontal: Spacing.md, paddingVertical: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: Spacing.md, gap: 10 },
  card: { width: CARD_WIDTH, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.line, borderRadius: Radius.lg, padding: Spacing.md, position: 'relative' },
  cardLocked: { opacity: 0.3 },
  rarityTag: { position: 'absolute', top: 10, right: 10, borderRadius: 4, paddingVertical: 2, paddingHorizontal: 6 },
  rarityText: { fontSize: 8, fontWeight: '700', letterSpacing: 1 },
  cardEmoji:  { fontSize: 32, marginBottom: 10, marginTop: 4 },
  cardName:   { fontSize: 12, fontWeight: '600', color: Colors.fg, marginBottom: 2 },
  cardPlace:  { fontSize: 10, color: Colors.fg2 },
  cardStatus: { fontSize: 9, color: Colors.fg3, marginTop: 6 },
});