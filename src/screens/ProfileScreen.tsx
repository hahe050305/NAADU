// screens/ProfileScreen.tsx
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, FontSize, Spacing, Radius } from '../constants/theme';
import { supabase } from '../services/ExplorationService';
import * as Application from 'expo-application';

function getAchievements(oliCount: number, zonesVisited: number) {
  return [
    { icon: '🌱', name: 'First Light', desc: 'Collect your first Oli', earned: oliCount >= 1 },
    { icon: '🚶', name: 'Walker', desc: 'Collect 3 Oli', earned: oliCount >= 3 },
    { icon: '✦',  name: 'Beta Tester', desc: 'Complete the 5 Oli challenge', earned: oliCount >= 5 },
    { icon: '🌳', name: 'Park Regular', desc: 'Visit Sundharam Park', earned: zonesVisited >= 1 },
    { icon: '🛕', name: 'Temple Walker', desc: 'Visit Meenakshi Temple', earned: zonesVisited >= 2 },
    { icon: '👑', name: 'Zone King', desc: 'Visit 5 real zones', earned: zonesVisited >= 5 },
  ];
}

function getLevel(oliCount: number): number {
  if (oliCount >= 20) return 5;
  if (oliCount >= 10) return 4;
  if (oliCount >= 5)  return 3;
  if (oliCount >= 2)  return 2;
  return 1;
}

function getTitle(oliCount: number): string {
  if (oliCount >= 20) return 'Madurai Legend';
  if (oliCount >= 10) return 'City Explorer';
  if (oliCount >= 5)  return 'Wanderer';
  if (oliCount >= 1)  return 'Newcomer';
  return 'Not started yet';
}

function getXPProgress(oliCount: number): number {
  const thresholds = [0, 2, 5, 10, 20];
  const level = getLevel(oliCount);
  const prev  = thresholds[level - 1];
  const next  = thresholds[level] ?? 20;
  return Math.min(100, Math.round(((oliCount - prev) / (next - prev)) * 100));
}

export default function ProfileScreen({ onLogout }: { onLogout?: () => void }) {
  const [profile, setProfile] = useState<{ username: string; oli_count: number } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadLiveProfile() {
      try {
        // FIXED: Corrected lowercase casing to getAndroidId() and used direct Platform named import
        const deviceId = Platform.OS === 'android' 
          ? await Application.getAndroidId() 
          : await Application.getIosIdForVendorAsync();

        if (!deviceId) return;

        // Reactive DB Hook: Queries real user entries tracking updates
        const { data, error } = await supabase
          .from('user_profiles')
          .select('username, oli_count')
          .eq('device_id', deviceId)
          .single();

        if (data) {
          setProfile({
            username: data.username,
            oli_count: data.oli_count ?? 0
          });
        }
      } catch (err) {
        console.error("Profile Engine failed to pull:", err);
      } finally {
        setLoading(false);
      }
    }

    loadLiveProfile();
  }, []);

  if (loading) {
    return (
      <SafeAreaView style={[s.safe, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator color={Colors.gold} size="large" />
      </SafeAreaView>
    );
  }

  const name = profile?.username ?? 'Explorer_Unknown';
  const oliCount = profile?.oli_count ?? 0;
  const level = getLevel(oliCount);
  const title = getTitle(oliCount);
  const xpProgress = getXPProgress(oliCount);
  const achievements = getAchievements(oliCount, oliCount);
  const earnedCount = achievements.filter(a => a.earned).length;

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={s.hero}>
          <View style={s.avatarWrap}>
            <View style={s.avatar}>
              <Text style={s.avatarEmoji}>{oliCount >= 5 ? '🌟' : oliCount >= 1 ? '✦' : '🧑'}</Text>
            </View>
            <View style={s.levelBadge}>
              <Text style={s.levelText}>LV.{level}</Text>
            </View>
          </View>
          <Text style={s.playerName}>{name.toUpperCase()}</Text>
          <Text style={s.playerTitle}>{title}</Text>
        </View>

        <View style={s.xpSection}>
          <View style={s.xpBarBg}>
            <View style={[s.xpBarFill, { width: `${xpProgress}%` }]} />
          </View>
          <View style={s.xpLabels}>
            <Text style={s.xpLabel}>{oliCount} Oli</Text>
            <Text style={s.xpLabel}>{oliCount >= 20 ? 'Max level' : `LV.${level + 1} →`}</Text>
          </View>
        </View>

        <View style={s.statsGrid}>
          <View style={s.statCard}>
            <Text style={[s.statVal, { color: Colors.gold }]}>{oliCount}</Text>
            <Text style={s.statLbl}>OLI</Text>
          </View>
          <View style={s.statCard}>
            <Text style={[s.statVal, { color: Colors.cyan }]}>{oliCount}</Text>
            <Text style={s.statLbl}>ZONES</Text>
          </View>
          <View style={s.statCard}>
            <Text style={[s.statVal, { color: Colors.fg }]}>{level}</Text>
            <Text style={s.statLbl}>LEVEL</Text>
          </View>
          <View style={s.statCard}>
            <Text style={[s.statVal, { color: Colors.rose }]}>{earnedCount}</Text>
            <Text style={s.statLbl}>BADGES</Text>
          </View>
        </View>

        {oliCount === 0 && (
          <View style={s.emptyCard}>
            <Text style={s.emptyIcon}>✦</Text>
            <Text style={s.emptyTitle}>Your journey hasn't started</Text>
            <Text style={s.emptyBody}>Go to the Map tab and tap EXPLORE NOW{"\n"}to collect your first Oli.</Text>
          </View>
        )}

        <Text style={s.sectionLabel}>ACHIEVEMENTS</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: Spacing.md, gap: 10 }}>
          {achievements.map((a, i) => (
            <View key={i} style={[s.badge, a.earned && s.badgeEarned, !a.earned && s.badgeLocked]}>
              <Text style={s.badgeIcon}>{a.icon}</Text>
              <Text style={[s.badgeName, a.earned && { color: Colors.gold }]}>{a.name}</Text>
              <Text style={s.badgeDesc}>{a.desc}</Text>
            </View>
          ))}
        </ScrollView>

        {onLogout && (
          <TouchableOpacity style={s.logoutBtn} onPress={onLogout}>
            <Text style={s.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.black },
  hero: { alignItems: 'center', paddingTop: Spacing.xl, paddingBottom: Spacing.lg },
  avatarWrap: { position: 'relative', marginBottom: Spacing.md },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.surface, borderWidth: 2, borderColor: Colors.gold, justifyContent: 'center', alignItems: 'center' },
  avatarEmoji: { fontSize: 36 },
  levelBadge: { position: 'absolute', bottom: -4, right: -4, backgroundColor: Colors.gold, borderRadius: 100, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 2, borderColor: Colors.black },
  levelText:   { fontSize: 9, fontWeight: '900', color: Colors.black },
  playerName:  { fontSize: 24, fontWeight: '900', color: Colors.fg, letterSpacing: 4 },
  playerTitle: { fontSize: 11, color: Colors.cyan, letterSpacing: 2, marginTop: 4 },
  xpSection: { paddingHorizontal: Spacing.md, marginBottom: Spacing.md },
  xpBarBg: { height: 6, backgroundColor: '#ffffff10', borderRadius: 3, overflow: 'hidden' },
  xpBarFill: { height: '100%', backgroundColor: Colors.gold, borderRadius: 3 },
  xpLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  xpLabel: { fontSize: 10, color: Colors.fg2 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: Spacing.md, gap: 10, marginBottom: Spacing.md },
  statCard: { width: '47%', backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.line, borderRadius: Radius.md, padding: Spacing.md, alignItems: 'center' },
  statVal: { fontSize: 32, fontWeight: '900' },
  statLbl: { fontSize: 9, color: Colors.fg3, letterSpacing: 1, marginTop: 4 },
  emptyCard: { marginHorizontal: Spacing.md, marginBottom: Spacing.md, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.line, borderRadius: Radius.lg, padding: Spacing.lg, alignItems: 'center' },
  emptyIcon:  { fontSize: 32, marginBottom: 10, color: Colors.gold },
  emptyTitle: { fontSize: FontSize.base, fontWeight: '700', color: Colors.fg, marginBottom: 8 },
  emptyBody:  { fontSize: FontSize.sm, color: Colors.fg2, textAlign: 'center', lineHeight: 20 },
  sectionLabel: { fontSize: FontSize.xs, color: Colors.fg3, letterSpacing: 3, paddingHorizontal: Spacing.md, paddingVertical: 10 },
  badge: { width: 90, alignItems: 'center', backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.line, borderRadius: Radius.md, padding: 12 },
  badgeEarned: { borderColor: Colors.gold, backgroundColor: '#f0c04008' },
  badgeLocked: { opacity: 0.3 },
  badgeIcon:   { fontSize: 24, marginBottom: 6 },
  badgeName:   { fontSize: 9, color: Colors.fg2, textAlign: 'center', fontWeight: '700', marginBottom: 3 },
  badgeDesc:   { fontSize: 8, color: Colors.fg3, textAlign: 'center', lineHeight: 11 },
  logoutBtn: { margin: Spacing.lg, padding: 14, borderWidth: 1, borderColor: Colors.line, borderRadius: Radius.md, alignItems: 'center' },
  logoutText: { fontSize: FontSize.sm, color: Colors.fg3 },
});