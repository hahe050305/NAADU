// screens/OnboardingScreen.tsx
import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Dimensions, Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, FontSize, Spacing, Radius } from '../constants/theme';
import { ONBOARDING_STEPS } from '../constants/onboarding';

const { height: SH } = Dimensions.get('window');

interface Props {
  onDone: () => void;
}

export default function OnboardingScreen({ onDone }: Props) {
  const [step, setStep] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  function nextStep() {
    if (step < ONBOARDING_STEPS.length - 1) {
      Animated.timing(fadeAnim, {
        toValue: 0, duration: 200, useNativeDriver: true,
      }).start(() => {
        setStep(s => s + 1);
        Animated.timing(fadeAnim, {
          toValue: 1, duration: 300, useNativeDriver: true,
        }).start();
      });
    } else {
      onDone();
    }
  }

  return (
    <Animated.View style={[s.root, { opacity: fadeAnim }]}>
      {step === 0 && <StepHook onNext={nextStep} />}
      {step === 1 && <StepRule onNext={nextStep} />}
      {step === 2 && <StepFirstZone onNext={nextStep} />}
    </Animated.View>
  );
}

// ── STEP 1 — HOOK ──────────────────────────────
function StepHook({ onNext }: { onNext: () => void }) {
  return (
    <View style={s.screen}>
      <LinearGradient colors={['#0a0a16', '#06060a']} style={StyleSheet.absoluteFill} />

      {/* Stars */}
      <View style={s.starsWrap}>
        {STARS.map((star, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              borderRadius: 99,
              backgroundColor: 'white',
              top: star.topVal,
              left: star.leftVal,
              width: star.size,
              height: star.size,
              opacity: star.opacity,
            }}
          />
        ))}
      </View>

      {/* Skyline */}
      <View style={s.skylineWrap}>
        <SkylineSilhouette />
      </View>
      <View style={s.horizonGlow} />

      {/* Content */}
      <View style={s.hookContent}>
        <Text style={s.wordmark}>NAADU</Text>
        <Text style={s.wordmarkTamil}>நாடு</Text>
        <Text style={s.hookSub}>
          Your city has{' '}
          <Text style={{ color: Colors.fg }}>hidden energy.</Text>{'\n'}
          Walk to real places. Collect it.{'\n'}
          <Text style={{ color: Colors.fg }}>Own Madurai.</Text>
        </Text>
        <TouchableOpacity style={s.btnGold} onPress={onNext}>
          <Text style={s.btnGoldText}>BEGIN</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── STEP 2 — HOW IT WORKS ──────────────────────
function StepRule({ onNext }: { onNext: () => void }) {
  const data = ONBOARDING_STEPS[1];
  // Fix: data.steps may be undefined per TS — guard it
  const steps = data.steps ?? [];

  return (
    <View style={s.screen}>
      <LinearGradient colors={['#0a0a16', '#06060a']} style={StyleSheet.absoluteFill} />

      <View style={s.ruleContent}>
        <Text style={s.stepLabel}>HOW IT WORKS</Text>
        <Text style={s.ruleHeadline}>
          Three steps.{'\n'}
          <Text style={{ color: Colors.gold }}>One city.</Text>
        </Text>

        <View style={s.stepsList}>
          {steps.map((step, i) => (
            <View key={i} style={s.stepRow}>
              <Text style={s.stepNum}>{step.num}</Text>
              <View style={s.stepIconWrap}>
                <Text style={s.stepIcon}>{step.icon}</Text>
              </View>
              <View style={s.stepText}>
                <Text style={s.stepTitle}>{step.title}</Text>
                <Text style={s.stepDesc}>{step.desc}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={s.ruleNav}>
          <DotsIndicator total={3} current={1} />
          <TouchableOpacity style={s.btnOutline} onPress={onNext}>
            <Text style={s.btnOutlineText}>NEXT</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

// ── STEP 3 — FIRST ZONE ────────────────────────
function StepFirstZone({ onNext }: { onNext: () => void }) {
  return (
    <View style={s.screen}>
      <LinearGradient colors={['#0a0a16', '#06060a']} style={StyleSheet.absoluteFill} />

      <View style={s.fzContent}>
        <Text style={s.stepLabel}>YOUR FIRST ZONE</Text>
        <Text style={s.fzHeadline}>
          Sundharam Park{'\n'}
          <Text style={{ color: Colors.gold }}>is calling.</Text>
        </Text>
        <Text style={s.fzSub}>
          Walk there and collect your first Aura.{'\n'}
          Your city journey starts with one step.
        </Text>

        {/* Mini map preview */}
        <View style={s.miniMap}>
          <LinearGradient colors={['#0e0e1a', '#0a0a14']} style={StyleSheet.absoluteFill} />
          {/* Grid lines — using fixed numbers, not percentages */}
          <View style={[s.gridLine, { top: 60,  left: 0,   right: 0,  height: 1 }]} />
          <View style={[s.gridLine, { top: 120, left: 0,   right: 0,  height: 1 }]} />
          <View style={[s.gridLine, { top: 180, left: 0,   right: 0,  height: 1 }]} />
          <View style={[s.gridLine, { left: 80,  top: 0, bottom: 0, width: 1 }]} />
          <View style={[s.gridLine, { left: 160, top: 0, bottom: 0, width: 1 }]} />
          <View style={[s.gridLine, { left: 240, top: 0, bottom: 0, width: 1 }]} />

          {/* Zone glow */}
          <View style={s.zoneGlow} />

          {/* Zone marker */}
          <View style={s.zoneMarker}>
            <Text style={{ fontSize: 16 }}>🌳</Text>
          </View>

          {/* Player dot */}
          <View style={s.playerDot} />
          <View style={s.playerRing} />

          {/* Distance label */}
          <View style={s.distLabel}>
            <Text style={s.distLabelText}>0.3 km</Text>
          </View>

          {/* Zone callout */}
          <View style={s.zoneCallout}>
            <Text style={s.zoneCalloutName}>🌳 Sundharam Park</Text>
            <Text style={s.zoneCalloutMeta}>Aura available · Walk there</Text>
          </View>
        </View>

        <TouchableOpacity style={s.btnGold} onPress={onNext}>
          <Text style={s.btnGoldText}>LETS GO</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onNext}>
          <Text style={s.skipText}>Skip intro</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── DOTS ───────────────────────────────────────
function DotsIndicator({ total, current }: { total: number; current: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={[s.dot, i === current && s.dotActive]} />
      ))}
    </View>
  );
}

// ── SKYLINE ────────────────────────────────────
function SkylineSilhouette() {
  return (
    <View style={sl.wrap}>
      <View style={sl.ground} />
      {/* Main gopuram */}
      <View style={[sl.shape, { left: 160, bottom: 0, width: 40, height: 160,
        borderTopLeftRadius: 4, borderTopRightRadius: 4 }]} />
      {/* Tiers */}
      {([0, 20, 40, 60, 80, 100] as number[]).map((h, i) => (
        <View key={i} style={[sl.tier, {
          bottom: h,
          width: 40 + (5 - i) * 14,
          left: 160 - (5 - i) * 7,
        }]} />
      ))}
      {/* Buildings left */}
      <View style={[sl.shape, { left: 10,  bottom: 0, width: 35, height: 70 }]} />
      <View style={[sl.shape, { left: 55,  bottom: 0, width: 28, height: 55 }]} />
      <View style={[sl.shape, { left: 90,  bottom: 0, width: 22, height: 80 }]} />
      <View style={[sl.shape, { left: 120, bottom: 0, width: 30, height: 60 }]} />
      {/* Buildings right */}
      <View style={[sl.shape, { right: 100, bottom: 0, width: 30, height: 65 }]} />
      <View style={[sl.shape, { right: 65,  bottom: 0, width: 25, height: 50 }]} />
      <View style={[sl.shape, { right: 10,  bottom: 0, width: 50, height: 90 }]} />
      {/* Street lights */}
      {([60, 200, 340] as number[]).map((x, i) => (
        <React.Fragment key={i}>
          <View style={[sl.lightPole, { left: x }]} />
          <View style={[sl.lightBulb, { left: x - 2 }]} />
        </React.Fragment>
      ))}
    </View>
  );
}

// ── STAR DATA — fixed numbers, no % strings ────
const STARS = Array.from({ length: 40 }, () => ({
  topVal:  Math.random() * (SH * 0.6),
  leftVal: Math.random() * 400,
  size:    Math.random() * 2 + 1,
  opacity: Math.random() * 0.5 + 0.1,
}));

// ── STYLES ─────────────────────────────────────
const s = StyleSheet.create({
  root:   { flex: 1, backgroundColor: Colors.black },
  screen: { flex: 1 },

  starsWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },

  skylineWrap: {
    position: 'absolute', bottom: '30%', left: 0, right: 0,
    height: SH * 0.35,
  },
  horizonGlow: {
    position: 'absolute',
    bottom: '32%', left: '10%', right: '10%',
    height: 80, backgroundColor: Colors.gold,
    opacity: 0.06, borderRadius: 40,
  },

  hookContent: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    padding: Spacing.lg, paddingBottom: 56, alignItems: 'center',
  },
  wordmark: {
    fontSize: 64, fontWeight: '900', color: Colors.gold,
    letterSpacing: 10, textAlign: 'center',
    textShadowColor: Colors.gold, textShadowRadius: 30,
    textShadowOffset: { width: 0, height: 0 },
  },
  wordmarkTamil: {
    fontSize: 20, color: '#f0c04070', letterSpacing: 6,
    textAlign: 'center', marginBottom: 20, fontWeight: '300',
  },
  hookSub: {
    fontSize: FontSize.base, color: Colors.fg2,
    textAlign: 'center', lineHeight: 24, marginBottom: 40,
  },

  ruleContent: { flex: 1, padding: Spacing.lg, paddingTop: 56 },
  stepLabel: {
    fontSize: FontSize.xs, color: Colors.gold,
    letterSpacing: 4, marginBottom: 16,
  },
  ruleHeadline: {
    fontSize: 40, fontWeight: '900', color: Colors.fg,
    lineHeight: 46, marginBottom: 32,
  },
  stepsList: { flex: 1 },
  stepRow: {
    flexDirection: 'row', alignItems: 'flex-start',
    gap: 14, paddingVertical: 18,
    borderBottomWidth: 1, borderBottomColor: Colors.line,
  },
  stepNum: {
    fontSize: 40, fontWeight: '900', color: Colors.fg3,
    width: 32, lineHeight: 46,
  },
  stepIconWrap: {
    width: 44, height: 44, borderRadius: 12,
    backgroundColor: Colors.surface, borderWidth: 1,
    borderColor: Colors.gold, justifyContent: 'center',
    alignItems: 'center',
  },
  stepIcon:  { fontSize: 20 },
  stepText:  { flex: 1, paddingTop: 4 },
  stepTitle: { fontSize: FontSize.base, fontWeight: '600', color: Colors.fg, marginBottom: 3 },
  stepDesc:  { fontSize: FontSize.xs, color: Colors.fg2, lineHeight: 18 },
  ruleNav: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', paddingTop: 20, paddingBottom: 32,
  },

  fzContent: { flex: 1, padding: Spacing.lg, paddingTop: 56 },
  fzHeadline: {
    fontSize: 38, fontWeight: '900', color: Colors.fg,
    lineHeight: 44, marginBottom: 12,
  },
  fzSub: {
    fontSize: FontSize.sm, color: Colors.fg2,
    lineHeight: 22, marginBottom: 24,
  },

  miniMap: {
    height: 220, borderRadius: Radius.lg, overflow: 'hidden',
    borderWidth: 1, borderColor: Colors.line, marginBottom: 28,
  },
  gridLine: { position: 'absolute', backgroundColor: '#ffffff04' },
  zoneGlow: {
    position: 'absolute', top: 60, left: 80,
    width: 100, height: 100, borderRadius: 50,
    backgroundColor: Colors.gold, opacity: 0.08,
  },
  zoneMarker: {
    position: 'absolute', top: 80, left: 110,
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: '#f0c04020', borderWidth: 1,
    borderColor: Colors.gold,
    justifyContent: 'center', alignItems: 'center',
  },
  playerDot: {
    position: 'absolute', top: 105, left: 185,
    width: 14, height: 14, borderRadius: 7,
    backgroundColor: Colors.cyan,
  },
  playerRing: {
    position: 'absolute', top: 99, left: 179,
    width: 26, height: 26, borderRadius: 13,
    borderWidth: 1, borderColor: Colors.cyan, opacity: 0.4,
  },
  distLabel: {
    position: 'absolute', top: 62, left: 130,
    backgroundColor: Colors.card,
    borderWidth: 1, borderColor: '#f0c04030',
    borderRadius: 6, paddingVertical: 3, paddingHorizontal: 8,
  },
  distLabelText: { fontSize: 10, color: Colors.gold },
  zoneCallout: {
    position: 'absolute', top: 14, left: 0, right: 0,
    alignItems: 'center',
  },
  zoneCalloutName: { fontSize: 13, fontWeight: '600', color: Colors.gold },
  zoneCalloutMeta: { fontSize: 10, color: Colors.fg2, marginTop: 2 },

  btnGold: {
    backgroundColor: Colors.gold, borderRadius: Radius.sm,
    paddingVertical: 17, alignItems: 'center',
    marginBottom: 14, width: '100%',
  },
  btnGoldText: {
    fontSize: FontSize.base, fontWeight: '700',
    color: Colors.black, letterSpacing: 3,
  },
  btnOutline: {
    borderWidth: 1, borderColor: Colors.gold,
    borderRadius: Radius.sm,
    paddingVertical: 13, paddingHorizontal: 28,
  },
  btnOutlineText: {
    fontSize: FontSize.sm, color: Colors.gold,
    fontWeight: '700', letterSpacing: 2,
  },
  skipText: {
    fontSize: FontSize.sm, color: Colors.fg3, textAlign: 'center',
  },
  dot: {
    width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.fg3,
  },
  dotActive: {
    width: 20, borderRadius: 3, backgroundColor: Colors.gold,
  },
});

const sl = StyleSheet.create({
  wrap:      { flex: 1, position: 'relative' },
  ground:    { position: 'absolute', bottom: 0, left: 0, right: 0, height: 4, backgroundColor: '#f0c04015' },
  shape:     { position: 'absolute', backgroundColor: '#f0c04018' },
  tier:      { position: 'absolute', height: 6, backgroundColor: '#f0c04020', borderRadius: 1 },
  lightPole: { position: 'absolute', bottom: 0, width: 1, height: 30, backgroundColor: '#f0c04030' },
  lightBulb: { position: 'absolute', bottom: 28, width: 5, height: 5, borderRadius: 3, backgroundColor: '#f0c04060' },
});