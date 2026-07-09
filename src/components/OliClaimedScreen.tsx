// components/OliClaimedScreen.tsx
// Beta complete card now shows: nearest real zone, 24h double-reward
// countdown, and a rank-claim hook to drive immediate outdoor action.

import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions, Modal,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, FontSize, Spacing, Radius } from '../constants/theme';
import TutorialCompleteCard from './TutorialCompleteCard';
import { EnrichedZone } from '../hooks/useNearbyZones';

const { width: SW } = Dimensions.get('window');

interface NearestZone {
  name:        string;
  emoji:       string;
  rarity:      string;
  distanceLabel: string | number; // Updated typing to accurately check numeric metrics
  description: string;
}

interface Props {
  visible:      boolean;
  olisFound:    number;
  betaTarget:   number;
  nearestZone?: NearestZone | null;
  onContinue:   () => void;
  onGoOutside:  () => void;
}

let tutorialCompleteTime: number | null = null;

function useCountdown(active: boolean) {
  const [remaining, setRemaining] = useState('24:00:00');

  useEffect(() => {
    if (!active) return;
    if (!tutorialCompleteTime) tutorialCompleteTime = Date.now();

    const interval = setInterval(() => {
      const elapsed = Date.now() - (tutorialCompleteTime ?? Date.now());
      const remainMs = Math.max(0, 24 * 60 * 60 * 1000 - elapsed);
      const h = Math.floor(remainMs / 3600000);
      const m = Math.floor((remainMs % 3600000) / 60000);
      const sec = Math.floor((remainMs % 60000) / 1000);
      setRemaining(
        `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
      );
    }, 1000);

    return () => clearInterval(interval);
  }, [active]);

  return remaining;
}

export default function OliClaimedScreen({
  visible, olisFound, betaTarget, nearestZone, onContinue, onGoOutside,
}: Props) {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const glowAnim  = useRef(new Animated.Value(0)).current;
  
  const justFinishedBeta = betaTarget > 0 && olisFound >= betaTarget;
  const countdown = useCountdown(justFinishedBeta && visible);

  // 🛡️ Proximity Rule Check: Validate if a zone is within active target claiming boundary (<= 50 meters)
  const isWithinClaimDistance = nearestZone 
    ? (typeof nearestZone.distanceLabel === 'number' 
        ? nearestZone.distanceLabel <= 50 
        : parseFloat(nearestZone.distanceLabel) <= 50)
    : false;

  // Active zone flag updates to false if target is too far away
  const activeValidZone = isWithinClaimDistance ? nearestZone : null;

  useEffect(() => {
    if (visible) {
      Animated.sequence([
        Animated.timing(fadeAnim,  { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.spring(scaleAnim, { toValue: 1, tension: 50, friction: 7, useNativeDriver: true }),
        Animated.loop(
          Animated.sequence([
            Animated.timing(glowAnim, { toValue: 1,   duration: 900, useNativeDriver: true }),
            Animated.timing(glowAnim, { toValue: 0.3, duration: 900, useNativeDriver: true }),
          ]),
          { iterations: justFinishedBeta ? 5 : 2 }
        ),
      ]).start();
    } else {
      scaleAnim.setValue(0);
      fadeAnim.setValue(0);
      glowAnim.setValue(0);
    }
  }, [visible]);

  if (!visible) return null;

  return (
    <Modal transparent animationType="none" visible={visible}>
      <Animated.View style={[s.root, { opacity: fadeAnim }]}>
        <LinearGradient
          colors={justFinishedBeta ? ['#100510', '#06060a'] : ['#0a0a16', '#06060a']}
          style={StyleSheet.absoluteFill}
        />

        <Animated.View style={[s.ring, s.ring1, { opacity: glowAnim }]} />
        {justFinishedBeta && (
          <Animated.View style={[s.ring, s.ring2, { opacity: glowAnim }]} />
        )}

        <Animated.View style={[s.content, { transform: [{ scale: scaleAnim }] }]}>

          <View style={[s.iconWrap, (justFinishedBeta || activeValidZone) && s.iconWrapComplete]}>
            <Text style={s.icon}>{justFinishedBeta ? '🌟' : (activeValidZone ? '✨' : '✦')}</Text>
          </View>

          {/* Dynamic Top Text Labels */}
          <Text style={s.statusLabel}>
            {justFinishedBeta 
              ? 'TUTORIAL COMPLETE' 
              : (activeValidZone ? `${activeValidZone.rarity.toUpperCase()} AURA SYNCED` : 'OLI ABSORBED')}
          </Text>

          <Text style={s.title}>
            {justFinishedBeta
              ? 'You understand\nhow it works'
              : (activeValidZone ? activeValidZone.name : 'Your space\nis glowing')}
          </Text>

          <Text style={s.tamil}>
            {justFinishedBeta ? 'மதுரையின் ஒளி உன்னில்' : 'உன் இடம் ஒளிர்கிறது'}
          </Text>

          {/* Demo/Beta Progress Dots — Only show if we aren't displaying a valid zone card */}
          {!justFinishedBeta && !activeValidZone && (
            <View style={s.dotsRow}>
              {Array.from({ length: betaTarget }).map((_, i) => (
                <View key={i} style={[s.dot, i < olisFound && s.dotFilled]}>
                  <Text style={[s.dotText, i < olisFound && { color: Colors.gold }]}>
                    {i < olisFound ? '✦' : '○'}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Core Content Body Section */}
          <View style={s.section}>
            
            {/* Real World Zone Collection Card Display — strictly gated */}
            {activeValidZone && (
              <View style={s.zoneCard}>
                <View style={s.zoneCardTop}>
                  <Text style={s.zoneEmoji}>{activeValidZone.emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={s.zoneDistLabel}>
                      {typeof activeValidZone.distanceLabel === 'number' 
                        ? `${Math.round(activeValidZone.distanceLabel)}m away` 
                        : activeValidZone.distanceLabel}
                    </Text>
                    <Text style={s.zoneName}>{activeValidZone.name}</Text>
                    <Text style={s.zoneRarity}>
                      {activeValidZone.rarity.toUpperCase()} · Real Oli
                    </Text>
                  </View>
                </View>
                {activeValidZone.description ? (
                  <Text style={s.zoneDesc}>{activeValidZone.description}</Text>
                ) : null}
              </View>
            )}

            {/* Tutorial Elements */}
            {justFinishedBeta && (
              <>
                <View style={s.countdownCard}>
                  <Text style={s.countdownLabel}>
                    ⏳ First outdoor Oli is worth DOUBLE
                  </Text>
                  <Text style={s.countdownTimer}>{countdown}</Text>
                  <Text style={s.countdownSub}>remaining to claim the bonus</Text>
                </View>

                <View style={s.rankHook}>
                  <Text style={s.rankHookText}>
                    You're rank #1 right now. Your first real-world{'\n'}
                    Oli locks in your spot at the top.
                  </Text>
                </View>
              </>
            )}

            {/* Action Dynamic Control Buttons */}
            {justFinishedBeta ? (
              <TouchableOpacity style={s.btnGold} onPress={onGoOutside}>
                <Text style={s.btnGoldText}>EXPLORE MADURAI NOW</Text>
              </TouchableOpacity>
            ) : (
              <>
                <Text style={s.countText}>
                  {activeValidZone || betaTarget === 0
                    ? `${olisFound} ${olisFound === 1 ? 'Oli' : 'Oli'} collected` 
                    : `${olisFound} of ${betaTarget} Oli absorbed`}
                </Text>
                <TouchableOpacity style={s.btnGold} onPress={onContinue}>
                  <Text style={s.btnGoldText}>
                    {activeValidZone ? 'DISMISS AURA' : 'FIND NEXT OLI'}
                  </Text>
                </TouchableOpacity>
              </>
            )}
            
          </View>

        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const RING = SW * 1.3;
const s = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  ring: {
    position: 'absolute', width: RING, height: RING, borderRadius: RING / 2,
    borderWidth: 1, borderColor: Colors.gold,
  },
  ring1: { transform: [{ scale: 0.3 }] },
  ring2: { transform: [{ scale: 0.6 }] },

  content: { alignItems: 'center', paddingHorizontal: Spacing.lg, width: '100%' },
  iconWrap: {
    width: 96, height: 96, borderRadius: 48, backgroundColor: '#f0c04018',
    borderWidth: 2, borderColor: Colors.gold,
    justifyContent: 'center', alignItems: 'center', marginBottom: Spacing.lg,
  },
  iconWrapComplete: { width: 116, height: 116, borderRadius: 58, backgroundColor: '#f0c04028' },
  icon: { fontSize: 40 },

  statusLabel: { fontSize: FontSize.xs, color: Colors.gold, letterSpacing: 4, marginBottom: 8 },
  title: {
    fontSize: 28, fontWeight: '900', color: Colors.fg,
    textAlign: 'center', lineHeight: 34, marginBottom: 8,
  },
  tamil: { fontSize: 13, color: '#f0c04070', letterSpacing: 2, marginBottom: Spacing.md },

  dotsRow: { flexDirection: 'row', gap: 10, marginBottom: Spacing.xl },
  dot: {
    width: 34, height: 34, borderRadius: 17, backgroundColor: Colors.surface,
    borderWidth: 1, borderColor: Colors.line, justifyContent: 'center', alignItems: 'center',
  },
  dotFilled: { backgroundColor: '#f0c04020', borderColor: Colors.gold },
  dotText:   { fontSize: 14, color: Colors.fg3 },

  section: { width: '100%', alignItems: 'center' },

  // Nearest zone card
  zoneCard: {
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.gold,
    borderRadius: Radius.lg, padding: Spacing.md, marginBottom: 12, width: '100%',
  },
  zoneCardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 8 },
  zoneEmoji:   { fontSize: 30 },
  zoneDistLabel: { fontSize: 10, color: Colors.gold, letterSpacing: 1, marginBottom: 2 },
  zoneName:    { fontSize: FontSize.base, fontWeight: '700', color: Colors.fg },
  zoneRarity:  { fontSize: 9, color: Colors.fg3, marginTop: 2, letterSpacing: 1 },
  zoneDesc:    { fontSize: FontSize.xs, color: Colors.fg2, lineHeight: 18 },

  // Countdown card
  countdownCard: {
    backgroundColor: '#ff446610', borderWidth: 1, borderColor: '#ff446630',
    borderRadius: Radius.lg, padding: Spacing.md, marginBottom: 12, width: '100%',
    alignItems: 'center',
  },
  countdownLabel: { fontSize: FontSize.xs, color: Colors.rose, fontWeight: '700', marginBottom: 8, textAlign: 'center' },
  countdownTimer: {
    fontSize: 28, fontWeight: '900', color: Colors.rose,
    letterSpacing: 2, marginBottom: 4,
  },
  countdownSub: { fontSize: 9, color: Colors.fg3 },

  // Rank hook
  rankHook: {
    backgroundColor: '#00e8c810', borderWidth: 1, borderColor: '#00e8c830',
    borderRadius: Radius.md, padding: Spacing.sm, marginBottom: Spacing.lg, width: '100%',
  },
  rankHookText: { fontSize: FontSize.xs, color: Colors.cyan, textAlign: 'center', lineHeight: 17 },

  countText: { fontSize: FontSize.base, fontWeight: '700', color: Colors.fg, marginBottom: Spacing.lg },

  btnGold: {
    backgroundColor: Colors.gold, borderRadius: Radius.md,
    paddingVertical: 16, paddingHorizontal: 32,
    alignItems: 'center', width: '100%',
  },
  btnGoldText: { fontSize: FontSize.sm, fontWeight: '800', color: Colors.black, letterSpacing: 2 },
});