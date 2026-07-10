// screens/ProfileScreen.tsx
import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  ActivityIndicator, 
  Platform, 
  Switch, 
  Modal, 
  Animated, 
  Linking,
  useWindowDimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, FontSize, Spacing, Radius } from '../constants/theme';
import { supabase } from '../services/ExplorationService';
import { useOli } from './OliContext'; // 🔄 Import the unified context hook
import * as Application from 'expo-application';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import * as Clipboard from 'expo-clipboard';

function getAchievements(oliCount: number, zonesVisited: number) {
  return [
    { 
      icon: '🌱', 
      name: 'First Spark', 
      desc: 'Awakened your inner light by collecting your first Oli', 
      // 🌟 Fixed to >= so it stays unlocked as they progress
      earned: oliCount >= 1 
    },
    { 
      icon: '🚶', 
      name: 'Aura Wanderer', 
      desc: 'Harmonized with 3 distinct energy baselines', 
      earned: oliCount >= 3 
    },
    { 
      icon: '⚡',  
      name: 'Quantum Nexus', 
      desc: 'Completed the 5-Oli calibration barrier', 
      earned: oliCount >= 5 
    },
    { 
      icon: '🏙️', 
      name: 'District Surveyor', 
      desc: 'Explore and claim 3 unique real-world zones', 
      // 🌟 Fixed math threshold to match the description context
      earned: zonesVisited >= 3 
    },
    { 
      icon: '👑', 
      name: 'Grid Overlord', 
      desc: 'Claimed structural dominance across 5 unique real-world zones', 
      // 🌟 Fixed math threshold to match the description context
      earned: zonesVisited >= 5 
    },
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

interface ProfileProps {
  playerName?: string;
  onLogout?: () => void;
}

export default function ProfileScreen({ playerName, onLogout }: ProfileProps) {
  // 🛰️ Consume live values from the shared global core context
  const { totalOliCount, collectedZoneIds } = useOli();
  
  const [username, setUsername] = useState<string>(
  playerName || 'Explorer'
);
  const [loading, setLoading] = useState(true);
  
  // Customization States
  const [radarEnabled, setRadarEnabled] = useState(true);
  const [showShareModal, setShowShareModal] = useState(false);

  // Animation Refs
  const cardScale = useRef(new Animated.Value(0)).current;
  const haloRotate = useRef(new Animated.Value(0)).current;

  useEffect(() => {
  async function loadLiveProfile() {
    try {

      // Priority 1: Name received from Login flow
      if (playerName) {
        setUsername(playerName);
      }

      // Priority 2: Try Supabase if available
      const deviceId = Platform.OS === 'android'
        ? await Application.getAndroidId()
        : await Application.getIosIdForVendorAsync();

      if (deviceId) {

        const { data } = await supabase
          .from('user_profiles')
          .select('username')
          .eq('device_id', deviceId)
          .single();

        // Only override if database actually has username
        if (data?.username) {
          setUsername(data.username);
        }
      }

      const isTaskRunning =
        await TaskManager.isTaskRegisteredAsync('BACKGROUND_OLI_RADAR');

      setRadarEnabled(isTaskRunning);

    } catch (err) {
      console.error("Profile Engine failed to pull:", err);

    } finally {
      setLoading(false);
    }
  }

  loadLiveProfile();

}, [playerName]);

  // Background Tracker Customization Trigger
  const toggleBackgroundRadar = async (value: boolean) => {
    setRadarEnabled(value);
    try {
      if (!value) {
        const isRunning = await TaskManager.isTaskRegisteredAsync('BACKGROUND_OLI_RADAR');
        if (isRunning) {
          await Location.stopGeofencingAsync('BACKGROUND_OLI_RADAR');
          console.log("🔒 Background hardware tracking module stopped by user profile control.");
        }
      } else {
        console.log("🔓 Radar allowed. Tracking boundaries will refresh on next Map sweep.");
      }
    } catch (err) {
      console.error("Error updating geofence preference limits:", err);
    }
  };

  // Open Share Overlay Modal Animation Sequence
  const openShareCardSequence = () => {
    setShowShareModal(true);
    cardScale.setValue(0);
    haloRotate.setValue(0);

    Animated.parallel([
      Animated.spring(cardScale, {
        toValue: 1,
        friction: 6,
        tension: 35,
        useNativeDriver: true
      }),
      Animated.loop(
        Animated.timing(haloRotate, {
          toValue: 1,
          duration: 4000,
          useNativeDriver: true
        })
      )
    ]).start();
  };

  const handleSocialShare = async (platform: 'instagram' | 'whatsapp') => {
    const textMessage = `🔮 NAADU Aura Scan: I'm exploring the grid as a level ${level} "${title}"! Found ${totalOliCount} rare energy Olis. Can you match my tracking grid? 💎`;
    
    if (platform === 'whatsapp') {
      const whatsappUrl = `whatsapp://send?text=${encodeURIComponent(textMessage)}`;
      Linking.openURL(whatsappUrl).catch(async () => {
        await Clipboard.setStringAsync(textMessage);
        alert("WhatsApp not installed. Copied stats invite to clipboard!");
      });
    } else {
      const instagramDeepLink = 'instagram://camera';
      const instagramWebFallback = 'https://instagram.com';

      try {
        const supported = await Linking.canOpenURL(instagramDeepLink);
        
        if (supported) {
          await Linking.openURL(instagramDeepLink);
          await Clipboard.setStringAsync(textMessage);
        } else {
          await Linking.openURL(instagramWebFallback);
          await Clipboard.setStringAsync(textMessage);
          alert("Opening Instagram! Stats copied to clipboard—paste them into your story! 📝");
        }
      } catch (err) {
        await Clipboard.setStringAsync(textMessage);
        alert("Could not launch Instagram. Aura statistics safely copied to clipboard!");
      }
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[s.safe, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator color={Colors.gold} size="large" />
      </SafeAreaView>
    );
  }

  // Derive structural details safely from Context variables
  const level = getLevel(totalOliCount);
  const title = getTitle(totalOliCount);
  const xpProgress = getXPProgress(totalOliCount);
  const achievements = getAchievements(totalOliCount, collectedZoneIds.length);
  const earnedCount = achievements.filter(a => a.earned).length;

  const spinAnimation = haloRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        
        {/* Profile Stats Flex Action Button */}
        <TouchableOpacity style={s.shareTrigger} onPress={openShareCardSequence}>
          <Text style={s.shareTriggerText}>✨ Flex Stats</Text>
        </TouchableOpacity>

        <View style={s.hero}>
          <View style={s.avatarWrap}>
            <View style={s.avatar}>
              <Text style={s.avatarEmoji}>{totalOliCount >= 5 ? '🌟' : totalOliCount >= 1 ? '✦' : '🧑'}</Text>
            </View>
            <View style={s.levelBadge}>
              <Text style={s.levelText}>LV.{level}</Text>
            </View>
          </View>
          <Text style={s.playerName}>{username.toUpperCase()}</Text>
          <Text style={s.playerTitle}>{title}</Text>
        </View>

        <View style={s.xpSection}>
          <View style={s.xpBarBg}>
            <View style={[s.xpBarFill, { width: `${xpProgress}%` }]} />
          </View>
          <View style={s.xpLabels}>
            <Text style={s.xpLabel}>{totalOliCount} Oli</Text>
            <Text style={s.xpLabel}>{totalOliCount >= 20 ? 'Max level' : `LV.${level + 1} →`}</Text>
          </View>
        </View>

        {/* 🛠️ Dynamic Background Control Customization Panel */}
        <View style={s.toggleContainer}>
          <View style={s.toggleMeta}>
            <Text style={s.toggleHeading}>🔮 Background Radar Scan</Text>
            <Text style={s.toggleSub}>Haptic alerts when approaching Un-noticed Auras</Text>
          </View>
          <Switch
            value={radarEnabled}
            onValueChange={toggleBackgroundRadar}
            trackColor={{ false: '#1C1C1E', true: Colors.gold }}
            thumbColor={radarEnabled ? '#0C0C0E' : '#AEAEB2'}
          />
        </View>

        <View style={s.statsGrid}>
          <View style={s.statCard}>
            <Text style={[s.statVal, { color: Colors.gold }]}>{totalOliCount}</Text>
            <Text style={s.statLbl}>OLI</Text>
          </View>
          <View style={s.statCard}>
            <Text style={[s.statVal, { color: Colors.cyan }]}>{collectedZoneIds.length}</Text>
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

        {totalOliCount === 0 && (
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

      {/* 🃏 GAMIFIED OVERLAY PROFILE SHARING CARD COMPONENT */}
      <Modal transparent visible={showShareModal} animationType="fade">
        <View style={s.modalOverlay}>
          
          <Animated.View style={[s.haloGlow, { transform: [{ rotate: spinAnimation }] }]} />

          <Animated.View style={[s.shareCard, { transform: [{ scale: cardScale }] }]}>
            <Text style={s.cardBranding}>NAADU • AURA SCANNER</Text>
            
            <View style={s.cardAvatar}>
              <Text style={s.cardAvatarText}>{totalOliCount >= 5 ? '🌟' : '🧑'}</Text>
            </View>

            <Text style={s.cardUser}>{username.toUpperCase()}</Text>
            <Text style={s.cardTitleTag}>{title.toUpperCase()}</Text>

            <View style={s.cardMetricDivider} />

            <View style={s.cardMetricsRow}>
              <View style={s.cardMetricItem}>
                <Text style={s.cardMetricVal}>{totalOliCount}</Text>
                <Text style={s.cardMetricLbl}>OLIS</Text>
              </View>
              <View style={s.cardMetricItem}>
                <Text style={s.cardMetricVal}>LV.{level}</Text>
                <Text style={s.cardMetricLbl}>RANK</Text>
              </View>
              <View style={s.cardMetricItem}>
                <Text style={s.cardMetricVal}>{earnedCount}</Text>
                <Text style={s.cardMetricLbl}>BADGES</Text>
              </View>
            </View>

            <Text style={s.sharePrompt}>Publish Identity Metrics To:</Text>
            
            <View style={s.socialRow}>
              <TouchableOpacity style={[s.socialBtn, { backgroundColor: '#E1306C' }]} onPress={() => handleSocialShare('instagram')}>
                <Text style={s.socialBtnText}>📸 Story</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.socialBtn, { backgroundColor: '#25D366' }]} onPress={() => handleSocialShare('whatsapp')}>
                <Text style={s.socialBtnText}>💬 Chat</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={s.modalClose} onPress={() => setShowShareModal(false)}>
              <Text style={s.modalCloseText}>Close Blueprint</Text>
            </TouchableOpacity>
          </Animated.View>

        </View>
      </Modal>

    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0C0F14' },
  shareTrigger: { alignSelf: 'flex-end', marginHorizontal: Spacing.md, marginTop: Spacing.md, backgroundColor: '#1C1C1E', paddingVertical: 6, paddingHorizontal: 12, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.line },
  shareTriggerText: { color: Colors.gold, fontSize: 11, fontWeight: '700' },
  hero: { alignItems: 'center', marginTop: 10 },
  avatarWrap: { position: 'relative', width: 90, height: 90, marginBottom: 12 },
  avatar: { width: 90, height: 90, borderRadius: 45, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.line, justifyContent: 'center', alignItems: 'center' },
  avatarEmoji: { fontSize: 40 },
  levelBadge: { position: 'absolute', bottom: -4, right: -4, backgroundColor: Colors.gold, paddingVertical: 2, paddingHorizontal: 6, borderRadius: 8, borderWidth: 2, borderColor: '#0C0F14' },
  levelText: { color: '#0C0F14', fontSize: 10, fontWeight: '900' },
  playerName: { fontSize: 20, fontWeight: '900', color: Colors.fg, letterSpacing: 1 },
  playerTitle: { fontSize: 12, color: Colors.gold, marginTop: 2, fontWeight: '600', letterSpacing: 0.5 },
  xpSection: { paddingHorizontal: Spacing.md, marginTop: 20 },
  xpBarBg: { height: 6, backgroundColor: '#1C1C1E', borderRadius: 3, overflow: 'hidden' },
  xpBarFill: { height: '100%', backgroundColor: Colors.gold },
  xpLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  xpLabel: { fontSize: 10, color: Colors.fg3, fontWeight: '600' },
  toggleContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: Colors.surface, marginHorizontal: Spacing.md, marginTop: 24, padding: 14, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.line },
  toggleMeta: { flex: 1, paddingRight: 10 },
  toggleHeading: { fontSize: 13, fontWeight: '700', color: Colors.fg },
  toggleSub: { fontSize: 10, color: Colors.fg3, marginTop: 2 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: Spacing.md, gap: 10, marginTop: 20 },
  statCard: { width: (useWindowDimensions().width - 42) / 2, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.line, borderRadius: Radius.md, padding: 14, alignItems: 'center' },
  statVal: { fontSize: 22, fontWeight: '900' },
  statLbl: { fontSize: 9, color: Colors.fg3, letterSpacing: 1, marginTop: 2 },
  emptyCard: { backgroundColor: Colors.surface, marginHorizontal: Spacing.md, marginTop: 20, padding: 20, borderRadius: Radius.md, borderWidth: 1, borderColor: '#E2B13C30', alignItems: 'center' },
  emptyIcon: { fontSize: 24, color: Colors.gold, marginBottom: 8 },
  emptyTitle: { fontSize: 13, fontWeight: '700', color: Colors.fg, marginBottom: 4 },
  emptyBody: { fontSize: 11, color: Colors.fg2, textAlign: 'center', lineHeight: 16 },
  sectionLabel: { fontSize: FontSize.xs, color: Colors.fg3, letterSpacing: 3, paddingHorizontal: Spacing.md, paddingTop: 28, paddingBottom: 10 },
  badge: { width: 120, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.line, borderRadius: Radius.md, padding: 12, alignItems: 'center', height: 130 },
  badgeEarned: { borderColor: Colors.gold },
  badgeLocked: { opacity: 0.4 },
  badgeIcon: { fontSize: 28, marginBottom: 6 },
  badgeName: { fontSize: 11, fontWeight: '700', color: Colors.fg, textAlign: 'center', marginBottom: 2 },
  badgeDesc: { fontSize: 9, color: Colors.fg3, textAlign: 'center', lineHeight: 12 },
  logoutBtn: { marginHorizontal: Spacing.md, marginTop: 32, height: 48, backgroundColor: '#1C1C1E', borderRadius: Radius.md, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#E11D4830' },
  logoutText: { color: Colors.rose, fontSize: 13, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: '#000000F0', justifyContent: 'center', alignItems: 'center' },
  haloGlow: { position: 'absolute', width: 290, height: 410, borderRadius: Radius.lg, borderWidth: 2, borderColor: Colors.gold, opacity: 0.15, borderStyle: 'dashed' },
  shareCard: { width: 280, backgroundColor: '#11141B', borderWidth: 1, borderColor: '#222B3E', borderRadius: Radius.lg, padding: 24, alignItems: 'center', elevation: 20 },
  cardBranding: { fontSize: 9, fontWeight: '900', color: Colors.gold, letterSpacing: 2, marginBottom: 16 },
  cardAvatar: { width: 70, height: 70, borderRadius: 35, backgroundColor: '#1C202C', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: Colors.line, marginBottom: 12 },
  cardAvatarText: { fontSize: 32 },
  cardUser: { fontSize: 18, fontWeight: '900', color: '#F8FAFC', letterSpacing: 0.5 },
  cardTitleTag: { fontSize: 10, color: Colors.cyan, fontWeight: '700', marginTop: 2, letterSpacing: 1 },
  cardMetricDivider: { width: '40%', height: 1, backgroundColor: '#222B3E', marginVertical: 16 },
  cardMetricsRow: { flexDirection: 'row', width: '100%', justifyContent: 'space-around', marginBottom: 24 },
  cardMetricItem: { alignItems: 'center' },
  cardMetricVal: { fontSize: 18, fontWeight: '900', color: '#F8FAFC' },
  cardMetricLbl: { fontSize: 8, color: Colors.fg3, letterSpacing: 0.5, marginTop: 2 },
  sharePrompt: { fontSize: 11, color: Colors.fg2, fontWeight: '600', marginBottom: 12 },
  socialRow: { flexDirection: 'row', gap: 10, width: '100%', marginBottom: 20 },
  socialBtn: { flex: 1, height: 40, borderRadius: Radius.sm, justifyContent: 'center', alignItems: 'center', flexDirection: 'row' },
  socialBtnText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  modalClose: { paddingVertical: 4 },
  modalCloseText: { color: Colors.fg3, fontSize: 11, fontWeight: '600', textDecorationLine: 'underline' }
});