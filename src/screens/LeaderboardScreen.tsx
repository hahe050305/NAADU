// screens/LeaderboardScreen.tsx
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, FontSize, Spacing, Radius } from '../constants/theme';
import { supabase } from '../services/ExplorationService';
import * as Application from 'expo-application';

interface RealPlayer {
  name:     string;
  oliCount: number;
  isMe?:    boolean;
}

export default function LeaderboardScreen() {
  const [leaderboard, setLeaderboard] = useState<RealPlayer[]>([]);
  const [myRank, setMyRank] = useState<number>(1);
  const [myOli, setMyOli] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchLeaderboardMetrics() {
      try {
        // FIXED: Corrected lowercase casing to getAndroidId() and used direct Platform named import
        const deviceId = Platform.OS === 'android' 
          ? await Application.getAndroidId() 
          : await Application.getIosIdForVendorAsync();

        if (!deviceId) return;

        // Reactive Hook: Fetches profiles directly from the database table
        const { data, error } = await supabase
          .from('user_profiles')
          .select('username, oli_count, device_id')
          .order('oli_count', { ascending: false });

        if (data) {
          const formatted: RealPlayer[] = data.map(p => ({
            name: p.username || 'Anonymous Node',
            oliCount: p.oli_count ?? 0,
            isMe: p.device_id === deviceId
          }));

          setLeaderboard(formatted);

          const meIndex = formatted.findIndex(p => p.isMe);
          if (meIndex !== -1) {
            setMyRank(meIndex + 1);
            setMyOli(formatted[meIndex].oliCount);
          }
        }
      } catch (err) {
        console.error("Leaderboard metrics loop failed:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchLeaderboardMetrics();
  }, []);

  if (loading) {
    return (
      <SafeAreaView style={[s.safe, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator color={Colors.gold} size="large" />
      </SafeAreaView>
    );
  }

  const isOnlyPlayer = leaderboard.length <= 1;

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <Text style={s.title}>City Dominance</Text>
        <Text style={s.sub}>
          {isOnlyPlayer
            ? 'This week · Madurai · Be the first to lead'
            : `This week · Madurai · ${leaderboard.length} active players`}
        </Text>
      </View>

      <View style={s.myRankCard}>
        <Text style={s.myRankLabel}>YOUR RANK</Text>
        <Text style={s.myRankNum}>#{myRank}</Text>
        <Text style={s.myRankOli}>{myOli} Oli collected</Text>
      </View>

      {leaderboard.length === 0 ? (
        <View style={s.soloWrap}>
          <Text style={s.soloIcon}>🏆</Text>
          <Text style={s.soloTitle}>Waiting for grid sync...</Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
          {leaderboard.map((p, i) => (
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
  myRankCard: { marginHorizontal: Spacing.md, marginBottom: Spacing.lg, backgroundColor: '#f0c04010', borderWidth: 1, borderColor: '#f0c04030', borderRadius: Radius.lg, padding: Spacing.lg, alignItems: 'center' },
  myRankLabel: { fontSize: FontSize.xs, color: Colors.gold, letterSpacing: 3, marginBottom: 6 },
  myRankNum:   { fontSize: 48, fontWeight: '900', color: Colors.gold, lineHeight: 52 },
  myRankOli:   { fontSize: FontSize.sm, color: Colors.fg2, marginTop: 4 },
  soloWrap: { alignItems: 'center', paddingHorizontal: Spacing.lg, paddingTop: 24 },
  soloIcon:  { fontSize: 40, marginBottom: 16 },
  soloTitle: { fontSize: FontSize.lg, fontWeight: '700', color: Colors.fg, marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.line },
  rowMe:   { backgroundColor: '#f0c04008' },
  rowRank: { fontSize: 13, fontWeight: '700', color: Colors.fg3, width: 22 },
  rowAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.surface, justifyContent: 'center', alignItems: 'center' },
  rowInfo: { flex: 1 },
  rowName: { fontSize: 13, fontWeight: '500', color: Colors.fg },
  rowOli:  { fontSize: 12, fontWeight: '700', color: Colors.cyan },
  youTag:  { fontSize: 9, color: Colors.gold, letterSpacing: 1 },
});