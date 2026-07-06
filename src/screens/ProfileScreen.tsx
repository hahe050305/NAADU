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
  Linking
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, FontSize, Spacing, Radius } from '../constants/theme';
import { supabase } from '../services/ExplorationService';
import * as Application from 'expo-application';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import * as Clipboard from 'expo-clipboard';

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
  
  // Customization States
  const [radarEnabled, setRadarEnabled] = useState(true);
  const [showShareModal, setShowShareModal] = useState(false);

  // Animation Refs
  const cardScale = useRef(new Animated.Value(0)).current;
  const haloRotate = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    async function loadLiveProfile() {
      try {
        const deviceId = Platform.OS === 'android' 
          ? await Application.getAndroidId() 
          : await Application.getIosIdForVendorAsync();

        if (!deviceId) return;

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

        // Synchronize initial background geofencing state check
        const isTaskRunning = await TaskManager.isTaskRegisteredAsync('BACKGROUND_OLI_RADAR');
        setRadarEnabled(isTaskRunning);

      } catch (err) {
        console.error("Profile Engine failed to pull:", err);
      } finally {
        setLoading(false);
      }
    }

    loadLiveProfile();
  }, []);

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
    // Game-lore immersive tracking metrics update layout
    const textMessage = `🔮 NAADU Aura Scan: I'm exploring the grid as a level ${level} "${title}"! Found ${oliCount} rare energy Olis. Can you match my tracking grid? 💎`;
    
    if (platform === 'whatsapp') {
      const whatsappUrl = `whatsapp://send?text=${encodeURIComponent(textMessage)}`;
      Linking.openURL(whatsappUrl).catch(async () => {
        // ✅ Safe, native Expo-Clipboard API call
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
          // ✅ Copies string asynchronous data to background clip natively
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

  const name = profile?.username ?? 'Explorer_Unknown';
  const oliCount = profile?.oli_count ?? 0;
  const level = getLevel(oliCount);
  const title = getTitle(oliCount);
  const xpProgress = getXPProgress(oliCount);
  const achievements = getAchievements(oliCount, oliCount);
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

        {/* 🛠️ Dynamic Background Control Customization Panel */}
        <View style={s.toggleContainer}>
          <View style={s.toggleMeta}>
            <Text style={s.toggleHeading}>🔮 Background Radar Scan</Text>
            <Text style={s.toggleSub}>Haptic alerts when approaching uncontained Auras</Text>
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

      {/* 🃏 GAMIFIED OVERLAY PROFILE SHARING CARD COMPONENT */}
      <Modal transparent visible={showShareModal} animationType="fade">
        <View style={s.modalOverlay}>
          
          <Animated.View style={[s.haloGlow, { transform: [{ rotate: spinAnimation }] }]} />

          <Animated.View style={[s.shareCard, { transform: [{ scale: cardScale }] }]}>
            <Text style={s.cardBranding}>NAADU • AURA SCANNER</Text>
            
            <View style={s.cardAvatar}>
              <Text style={s.cardAvatarText}>{oliCount >= 5 ? '🌟' : '🧑'}</Text>
            </View>

            <Text style={s.cardUser}>{name.toUpperCase()}</Text>
            <Text style={s.cardTitleTag}>{title.toUpperCase()}</Text>

            <View style={s.cardMetricDivider} />

            <View style={s.cardMetricsRow}>
              <View style={s.cardMetricItem}>
                <Text style={s.cardMetricVal}>{oliCount}</Text>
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
  safe: { flex: 1, backgroundColor: Colors.black },
  shareTrigger: { alignSelf: 'flex-end', marginRight: Spacing.md, marginTop: Spacing.sm, backgroundColor: '#ffffff0a', borderWidth: 1, borderColor: Colors.line, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  shareTriggerText: { color: Colors.gold, fontSize: 11, fontWeight: '700' },
  hero: { alignItems: 'center', paddingTop: Spacing.sm, paddingBottom: Spacing.lg },
  avatarWrap: { position: 'relative', marginBottom: Spacing.md },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.surface, borderWidth: 2, borderColor: Colors.gold, justifyContent: 'center', alignItems: 'center' },
  avatarEmoji: { fontSize: 36 },
  levelBadge: { position: 'absolute', bottom: -4, right: -4, backgroundColor: Colors.gold, borderRadius: 100, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 2, borderColor: Colors.black },
  levelText:   { fontSize: 9, fontWeight: '900', color: Colors.black },
  playerName:  { fontSize: 24, fontWeight: '900', color: Colors.fg, letterSpacing: 4 },
  playerTitle: { fontSize: 11, color: Colors.cyan, letterSpacing: 2, marginTop: 4 },
  xpSection: { paddingHorizontal: Spacing.md, marginBottom: Spacing.lg },
  xpBarBg: { height: 6, backgroundColor: '#ffffff10', borderRadius: 3, overflow: 'hidden' },
  xpBarFill: { height: '100%', backgroundColor: Colors.gold, borderRadius: 3 },
  xpLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  xpLabel: { fontSize: 10, color: Colors.fg2 },
  
  // Customization Switch Styles
  toggleContainer: { flexDirection: 'row', backgroundColor: Colors.surface, marginHorizontal: Spacing.md, marginBottom: Spacing.lg, padding: 16, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.line, justifyContent: 'space-between', alignItems: 'center' },
  toggleMeta: { flex: 0.85 },
  toggleHeading: { color: Colors.fg, fontSize: 14, fontWeight: '700' },
  toggleSub: { color: Colors.fg3, fontSize: 10, marginTop: 2, lineHeight: 14 },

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

  // Modal Share System Style Sheets
  modalOverlay: { flex: 1, backgroundColor: 'rgba(4, 4, 6, 0.95)', justifyContent: 'center', alignItems: 'center' },
  haloGlow: { position: 'absolute', width: 280, height: 280, borderRadius: 140, backgroundColor: 'rgba(255, 215, 0, 0.08)', borderStyle: 'dashed', borderWidth: 2, borderColor: Colors.gold },
  shareCard: { width: '85%', backgroundColor: '#111115', borderRadius: 24, borderWidth: 2, borderColor: Colors.gold, padding: 24, alignItems: 'center' },
  cardBranding: { fontSize: 9, color: Colors.gold, letterSpacing: 3, fontWeight: '800', marginBottom: 16 },
  cardAvatar: { width: 70, height: 70, borderRadius: 35, backgroundColor: Colors.surface, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: Colors.line },
  cardAvatarText: { fontSize: 32 },
  cardUser: { fontSize: 20, fontWeight: '900', color: Colors.fg, marginTop: 12, letterSpacing: 2 },
  cardTitleTag: { fontSize: 10, color: Colors.cyan, letterSpacing: 1, marginTop: 4, fontWeight: '600' },
  cardMetricDivider: { width: '40%', height: 1, backgroundColor: Colors.line, marginVertical: 16 },
  cardMetricsRow: { flexDirection: 'row', width: '100%', justifyContent: 'space-around', marginBottom: 24 },
  cardMetricItem: { alignItems: 'center' },
  cardMetricVal: { fontSize: 20, fontWeight: '900', color: Colors.fg },
  cardMetricLbl: { fontSize: 8, color: Colors.fg3, marginTop: 2, letterSpacing: 1 },
  sharePrompt: { fontSize: 11, color: Colors.fg3, textTransform: 'uppercase', marginBottom: 12, letterSpacing: 1 },
  socialRow: { flexDirection: 'row', gap: 12, width: '100%' },
  socialBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  socialBtnText: { color: Colors.fg, fontWeight: '800', fontSize: 13 },
  modalClose: { marginTop: 20, padding: 8 },
  modalCloseText: { color: '#55555A', fontSize: 12, fontWeight: '600' }
});