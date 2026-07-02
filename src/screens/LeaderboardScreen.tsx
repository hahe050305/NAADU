// screens/LeaderboardScreen.tsx
// NO hardcoded players. Shows only real users from Firestore.
// Solo testers see themselves at #1 with an honest empty-board message.

import React from 'react';
import {
  View, Text, StyleSheet, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, FontSize, Spacing, Radius } from '../constants/theme';

interface RealPlayer {
  name:     string;
  oliCount: number;
  isMe?:    boolean;
}

interface Props {
  playerName: string;
  oliCount:   number;
  otherPlayers?: RealPlayer[]; // populated from Firestore later — empty for now
}

export default function LeaderboardScreen({
  playerName, oliCount, otherPlayers = [],
}: Props) {
  // Build the real list — only actual users
  const allPlayers: RealPlayer[] = [
    { name: playerName, oliCount, isMe: true },
    ...otherPlayers,
  ].sort((a, b) => b.oliCount - a.oliCount);

  const myRank = allPlayers.findIndex(p => p.isMe) + 1;
  const isOnlyPlayer = otherPlayers.length === 0;

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <Text style={s.title}>City Dominance</Text>
        <Text style={s.sub}>
          {isOnlyPlayer
            ? 'This week · Madurai · Be the first to lead'
            : `This week · Madurai · ${allPlayers.length} players`}
        </Text>
      </View>

      {/* Your rank — always shown prominently */}
      <View style={s.myRankCard}>
        <Text style={s.myRankLabel}>YOUR RANK</Text>
        <Text style={s.myRankNum}>#{myRank}</Text>
        <Text style={s.myRankOli}>{oliCount} Oli collected</Text>
      </View>

      {isOnlyPlayer ? (
        /* Solo state — honest, encouraging */
        <View style={s.soloWrap}>
          <Text style={s.soloIcon}>🏆</Text>
          <Text style={s.soloTitle}>You're the first explorer</Text>
          <Text style={s.soloBody}>
            No one else has joined NAADU yet in your circle.{'\n'}
            Share the app with friends — when they start{'\n'}
            exploring, the leaderboard comes alive.
          </Text>
        </View>
      ) : (
        /* Real list once other players exist */
        <ScrollView showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 100 }}>
          {allPlayers.map((p, i) => (
            <View key={i} style={[s.row, p.isMe && s.rowMe]}>
              <Text style={[s.rowRank, p.isMe && { color: Colors.gold }]}>
                {i + 1}
              </Text>
              <View style={s.rowAvatar}>
                <Text style={{ fontSize: 16 }}>🧑</Text>
              </View>
              <View style={s.rowInfo}>
                <Text style={s.rowName}>
                  {p.name}
                  {p.isMe && <Text style={s.youTag}> ◆ YOU</Text>}
                </Text>
              </View>
              <Text style={[s.rowOli, p.isMe && { color: Colors.gold }]}>
                {p.oliCount} Oli
              </Text>
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: Colors.black },
  header: { padding: Spacing.md, paddingTop: Spacing.lg },
  title:  { fontSize: 32, fontWeight: '900', color: Colors.fg, letterSpacing: 3 },
  sub:    { fontSize: FontSize.xs, color: Colors.fg2, marginTop: 4 },

  myRankCard: {
    marginHorizontal: Spacing.md, marginBottom: Spacing.lg,
    backgroundColor: '#f0c04010',
    borderWidth: 1, borderColor: '#f0c04030',
    borderRadius: Radius.lg, padding: Spacing.lg,
    alignItems: 'center',
  },
  myRankLabel: { fontSize: FontSize.xs, color: Colors.gold, letterSpacing: 3, marginBottom: 6 },
  myRankNum:   { fontSize: 48, fontWeight: '900', color: Colors.gold, lineHeight: 52 },
  myRankOli:   { fontSize: FontSize.sm, color: Colors.fg2, marginTop: 4 },

  soloWrap: {
    alignItems: 'center', paddingHorizontal: Spacing.lg, paddingTop: 24,
  },
  soloIcon:  { fontSize: 40, marginBottom: 16 },
  soloTitle: { fontSize: FontSize.lg, fontWeight: '700', color: Colors.fg, marginBottom: 10 },
  soloBody:  { fontSize: FontSize.sm, color: Colors.fg2, textAlign: 'center', lineHeight: 22 },

  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 14, paddingHorizontal: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: Colors.line,
  },
  rowMe:   { backgroundColor: '#f0c04008' },
  rowRank: { fontSize: 13, fontWeight: '700', color: Colors.fg3, width: 22 },
  rowAvatar: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: Colors.surface,
    justifyContent: 'center', alignItems: 'center',
  },
  rowInfo: { flex: 1 },
  rowName: { fontSize: 13, fontWeight: '500', color: Colors.fg },
  rowOli:  { fontSize: 12, fontWeight: '700', color: Colors.cyan },
  youTag:  { fontSize: 9, color: Colors.gold, letterSpacing: 1 },
});