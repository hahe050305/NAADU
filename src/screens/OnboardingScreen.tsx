// screens/OnboardingScreen.tsx
import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Dimensions, Animated, ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, FontSize, Spacing, Radius } from '../constants/theme';
import { ONBOARDING_STEPS } from '../constants/onboarding';

const { height: SH, width: SW } = Dimensions.get('window');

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
      {step === 1 && <StepRule stepIndex={step} onNext={nextStep} />}
      {step === 2 && <StepFirstZone onNext={nextStep} />}
    </Animated.View>
  );
}

// ── STEP 1 — HOOK (Intro) ──────────────────────
function StepHook({ onNext }: { onNext: () => void }) {
  const stepData = ONBOARDING_STEPS[0] || {};
  
  // FIXED: Mapping directly to the 'headline', 'tamil', and 'sub' properties from your schema definition
  const headingText = stepData.headline || "NAADU";
  const nativeText = stepData.tamil || "நாடு";
  const subContentText = stepData.sub || "Walk to real places. Collect it.";
  const ctaText = stepData.cta || "BEGIN";

  return (
    <View style={s.screen}>
      <LinearGradient colors={['#0a0a16', '#06060a']} style={StyleSheet.absoluteFill} />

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

      <View style={s.skylineWrap}>
        <SkylineSilhouette />
      </View>
      <View style={s.horizonGlow} />

      <View style={s.hookContent}>
        <Text style={s.wordmark}>{headingText}</Text>
        <Text style={s.wordmarkTamil}>{nativeText}</Text>
        
        <Text style={s.hookSub}>
          {subContentText}
        </Text>

        <TouchableOpacity style={s.btnGold} onPress={onNext}>
          <Text style={s.btnGoldText}>{ctaText}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── STEP 2 — HOW IT WORKS ──────────────────────
function StepRule({ onNext, stepIndex }: { onNext: () => void; stepIndex: number }) {
  const data = ONBOARDING_STEPS[1] || {};
  const stepsList = data.steps ?? [];

  return (
    <View style={s.screen}>
      <LinearGradient colors={['#0a0a16', '#06060a']} style={StyleSheet.absoluteFill} />

      <View style={s.ruleContent}>
        <Text style={s.stepLabel}>HOW IT WORKS</Text>
        <Text style={s.ruleHeadline}>
          Three steps.{'\n'}
          <Text style={{ color: Colors.gold }}>One city.</Text>
        </Text>

        <ScrollView style={s.stepsList} showsVerticalScrollIndicator={false}>
          {stepsList.map((stepItem, i) => (
            <View key={i} style={s.stepRow}>
              <Text style={s.stepNum}>{stepItem.num}</Text>
              <View style={s.stepIconWrap}>
                <Text style={s.stepIcon}>{stepItem.icon}</Text>
              </View>
              <View style={s.stepText}>
                <Text style={s.stepTitle}>{stepItem.title}</Text>
                <Text style={s.stepDesc}>{stepItem.desc}</Text>
              </View>
            </View>
          ))}
        </ScrollView>

        <View style={s.ruleNav}>
          <DotsIndicator total={3} current={stepIndex} />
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
  const data = ONBOARDING_STEPS[2] || {};
  
  // FIXED: Using the schema's available properties 'headline' and 'sub' for fallback parsing
  const dynamicTargetName = data.headline || "Sundharam Park";
  const subTextDescription = data.sub || "Walk there and collect your first Aura.";
  const ctaText = data.cta || "LETS GO";
  
  // Secondary fallback constants safely maintained without properties mapping error loops
  const dynamicTargetEmoji = "🌳";
  const dynamicDistance = "0.3 km";

  return (
    <View style={s.screen}>
      <LinearGradient colors={['#0a0a16', '#06060a']} style={StyleSheet.absoluteFill} />

      <View style={s.fzContent}>
        <Text style={s.stepLabel}>YOUR FIRST ZONE</Text>
        <Text style={s.fzHeadline}>
          {dynamicTargetName}{'\n'}
          <Text style={{ color: Colors.gold }}>is calling.</Text>
        </Text>
        <Text style={s.fzSub}>
          {subTextDescription}
        </Text>

        <View style={s.miniMap}>
          <LinearGradient colors={['#0e0e1a', '#0a0a14']} style={StyleSheet.absoluteFill} />
          
          <View style={[s.gridLine, { top: '25%', left: 0, right: 0, height: 1 }]} />
          <View style={[s.gridLine, { top: '50%', left: 0, right: 0, height: 1 }]} />
          <View style={[s.gridLine, { top: '75%', left: 0, right: 0, height: 1 }]} />
          <View style={[s.gridLine, { left: '25%', top: 0, bottom: 0, width: 1 }]} />
          <View style={[s.gridLine, { left: '50%', top: 0, bottom: 0, width: 1 }]} />
          <View style={[s.gridLine, { left: '75%', top: 0, bottom: 0, width: 1 }]} />

          <View style={s.zoneGlow} />

          <View style={s.zoneMarker}>
            <Text style={{ fontSize: 16 }}>{dynamicTargetEmoji}</Text>
          </View>

          <View style={s.playerDot} />
          <View style={s.playerRing} />

          <View style={s.distLabel}>
            <Text style={s.distLabelText}>{dynamicDistance}</Text>
          </View>

          <View style={s.zoneCallout}>
            <Text style={s.zoneCalloutName}>{dynamicTargetEmoji} {dynamicTargetName}</Text>
            <Text style={s.zoneCalloutMeta}>Aura available · Walk there</Text>
          </View>
        </View>

        <TouchableOpacity style={s.btnGold} onPress={onNext}>
          <Text style={s.btnGoldText}>{ctaText}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ marginTop: 8 }} onPress={onNext}>
          <Text style={s.skipText}>Skip intro</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── DOTS INDICATOR ─────────────────────────────
function DotsIndicator({ total, current }: { total: number; current: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={[s.dot, i === current && s.dotActive]} />
      ))}
    </View>
  );
}

// ── RESPONSIVE SKYLINE SILHOUETTE ──────────────
function SkylineSilhouette() {
  const midPoint = SW / 2;
  const gopuramBaseWidth = 46;
  const gopuramLeftAnchor = midPoint - gopuramBaseWidth / 2;

  return (
    <View style={sl.wrap}>
      <View style={sl.ground} />
      
      <View style={[sl.shape, { left: gopuramLeftAnchor, bottom: 0, width: gopuramBaseWidth, height: 160, borderTopLeftRadius: 4, borderTopRightRadius: 4 }]} />
      
      {([0, 24, 48, 72, 96, 120] as number[]).map((h, i) => {
        const tierWidth = gopuramBaseWidth + (5 - i) * 12;
        return (
          <View key={i} style={[sl.tier, {
            bottom: h,
            width: tierWidth,
            left: midPoint - tierWidth / 2,
          }]} />
        );
      })}

      <View style={[sl.shape, { left: 12, bottom: 0, width: SW * 0.12, height: 70 }]} />
      <View style={[sl.shape, { left: 12 + (SW * 0.14), bottom: 0, width: SW * 0.08, height: 55 }]} />
      <View style={[sl.shape, { left: gopuramLeftAnchor - (SW * 0.13), bottom: 0, width: SW * 0.09, height: 80 }]} />
      
      <View style={[sl.shape, { right: gopuramLeftAnchor - (SW * 0.11), bottom: 0, width: SW * 0.09, height: 65 }]} />
      <View style={[sl.shape, { right: 45, bottom: 0, width: SW * 0.08, height: 50 }]} />
      <View style={[sl.shape, { right: 12, bottom: 0, width: SW * 0.14, height: 90 }]} />

      {([SW * 0.14, SW * 0.38, SW * 0.82] as number[]).map((x, i) => (
        <React.Fragment key={i}>
          <View style={[sl.lightPole, { left: x }]} />
          <View style={[sl.lightBulb, { left: x - 2 }]} />
        </React.Fragment>
      ))}
    </View>
  );
}

const STARS = Array.from({ length: 45 }, () => ({
  topVal: Math.random() * (SH * 0.55),
  leftVal: Math.random() * SW,
  size: Math.random() * 2 + 1,
  opacity: Math.random() * 0.55 + 0.1,
}));

// ── STYLES ─────────────────────────────────────
const s = StyleSheet.create({
  root:   { flex: 1, backgroundColor: Colors.black },
  screen: { flex: 1 },
  starsWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  skylineWrap: {
    position: 'absolute', bottom: '34%', left: 0, right: 0,
    height: SH * 0.32,
  },
  horizonGlow: {
    position: 'absolute',
    bottom: '34%', left: '6%', right: '6%',
    height: 55, backgroundColor: Colors.gold,
    opacity: 0.07, borderRadius: 40,
  },
  hookContent: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    padding: Spacing.lg, paddingBottom: 48, alignItems: 'center',
  },
  wordmark: {
    fontSize: 54, fontWeight: '900', color: Colors.gold,
    letterSpacing: 8, textAlign: 'center',
    textShadowColor: Colors.gold, textShadowRadius: 25,
    textShadowOffset: { width: 0, height: 0 },
  },
  wordmarkTamil: {
    fontSize: 22, color: '#f0c04080', letterSpacing: 6,
    textAlign: 'center', marginBottom: 24, fontWeight: '400',
  },
  hookSub: {
    fontSize: FontSize.base, color: Colors.fg2,
    textAlign: 'center', lineHeight: 24, marginBottom: 36,
  },
  ruleContent: { flex: 1, padding: Spacing.lg, paddingTop: 56 },
  stepLabel: {
    fontSize: FontSize.xs, color: Colors.gold,
    letterSpacing: 4, marginBottom: 12,
  },
  ruleHeadline: {
    fontSize: 36, fontWeight: '900', color: Colors.fg,
    lineHeight: 42, marginBottom: 24,
  },
  stepsList: { flex: 1, marginBottom: 12 },
  stepRow: {
    flexDirection: 'row', alignItems: 'flex-start',
    gap: 14, paddingVertical: 16,
    borderBottomWidth: 1, borderBottomColor: Colors.line,
  },
  stepNum: {
    fontSize: 36, fontWeight: '900', color: Colors.fg3,
    width: 32, lineHeight: 42,
  },
  stepIconWrap: {
    width: 44, height: 44, borderRadius: 12,
    backgroundColor: Colors.surface, borderWidth: 1,
    borderColor: Colors.gold, justifyContent: 'center',
    alignItems: 'center',
  },
  stepIcon:  { fontSize: 18 },
  stepText:  { flex: 1, paddingTop: 2 },
  stepTitle: { fontSize: FontSize.base, fontWeight: '600', color: Colors.fg, marginBottom: 4 },
  stepDesc:  { fontSize: FontSize.xs, color: Colors.fg2, lineHeight: 18 },
  ruleNav: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', paddingBottom: 24,
  },
  fzContent: { flex: 1, padding: Spacing.lg, paddingTop: 56 },
  fzHeadline: {
    fontSize: 34, fontWeight: '900', color: Colors.fg,
    lineHeight: 40, marginBottom: 12,
  },
  fzSub: {
    fontSize: FontSize.sm, color: Colors.fg2,
    lineHeight: 22, marginBottom: 20,
  },
  miniMap: {
    height: 210, borderRadius: Radius.lg, overflow: 'hidden',
    borderWidth: 1, borderColor: Colors.line, marginBottom: 24, position: 'relative',
  },
  gridLine: { position: 'absolute', backgroundColor: '#ffffff04' },
  zoneGlow: {
    position: 'absolute', top: '22%', left: '26%',
    width: 90, height: 90, borderRadius: 45,
    backgroundColor: Colors.gold, opacity: 0.08,
  },
  zoneMarker: {
    position: 'absolute', top: '34%', left: '34%',
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: '#f0c04020', borderWidth: 1,
    borderColor: Colors.gold,
    justifyContent: 'center', alignItems: 'center',
  },
  playerDot: {
    position: 'absolute', top: '50%', left: '62%',
    width: 14, height: 14, borderRadius: 7,
    backgroundColor: Colors.cyan,
  },
  playerRing: {
    position: 'absolute', top: '47%', left: '60%',
    width: 26, height: 26, borderRadius: 13,
    borderWidth: 1, borderColor: Colors.cyan, opacity: 0.4,
  },
  distLabel: {
    position: 'absolute', top: '26%', left: '48%',
    backgroundColor: Colors.card,
    borderWidth: 1, borderColor: '#f0c04030',
    borderRadius: 6, paddingVertical: 3, paddingHorizontal: 8,
  },
  distLabelText: { fontSize: 10, color: Colors.gold },
  zoneCallout: {
    position: 'absolute', bottom: 14, left: 0, right: 0,
    alignItems: 'center',
  },
  zoneCalloutName: { fontSize: 13, fontWeight: '600', color: Colors.gold },
  zoneCalloutMeta: { fontSize: 10, color: Colors.fg2, marginTop: 2 },
  btnGold: {
    backgroundColor: Colors.gold, borderRadius: Radius.sm,
    paddingVertical: 16, alignItems: 'center',
    marginBottom: 12, width: '100%',
  },
  btnGoldText: {
    fontSize: FontSize.base, fontWeight: '700',
    color: Colors.black, letterSpacing: 3,
  },
  btnOutline: {
    borderWidth: 1, borderColor: Colors.gold,
    borderRadius: Radius.sm,
    paddingVertical: 12, paddingHorizontal: 26,
  },
  btnOutlineText: {
    fontSize: FontSize.sm, color: Colors.gold,
    fontWeight: '700', letterSpacing: 2,
  },
  skipText: {
    fontSize: FontSize.sm, color: Colors.fg3, textAlign: 'center', paddingVertical: 4,
  },
  dot: {
    width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.fg3,
  },
  dotActive: {
    width: 18, borderRadius: 3, backgroundColor: Colors.gold,
  },
});

const sl = StyleSheet.create({
  wrap:      { flex: 1, position: 'relative' },
  ground:    { position: 'absolute', bottom: 0, left: 0, right: 0, height: 3, backgroundColor: '#f0c04015' },
  shape:     { position: 'absolute', backgroundColor: '#f0c04018' },
  tier:      { position: 'absolute', height: 5, backgroundColor: '#f0c04020', borderRadius: 1 },
  lightPole: { position: 'absolute', bottom: 0, width: 1, height: 28, backgroundColor: '#f0c04030' },
  lightBulb: { position: 'absolute', bottom: 26, width: 4, height: 4, borderRadius: 2, backgroundColor: '#f0c04060' },
});