// screens/OnboardingScreen.tsx
import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Animated,
  ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, FontSize, Spacing, Radius } from '../constants/theme';
import { ONBOARDING_STEPS } from '../constants/onboarding';

interface Props {
  onDone: () => void;
}

export default function OnboardingScreen({ onDone }: Props) {
  // Now managing only 2 steps (Index 0 and Index 1)
  const [step, setStep] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  function nextStep() {
    if (step < 1) { 
      Animated.timing(fadeAnim, {
        toValue: 0, duration: 200, useNativeDriver: true,
      }).start(() => {
        setStep(s => s + 1);
        Animated.timing(fadeAnim, {
          toValue: 1, duration: 300, useNativeDriver: true,
        }).start();
      });
    } else {
      onDone(); // Safely exits onboarding after Step 2 completes
    }
  }

  return (
    <Animated.View style={[s.root, { opacity: fadeAnim }]}>
      {step === 0 && <StepHook onNext={nextStep} />}
      {step === 1 && <StepRule stepIndex={step} onNext={nextStep} />}
    </Animated.View>
  );
}

// ── STEP 1 — HOOK (Intro) ──────────────────────
function StepHook({ onNext }: { onNext: () => void }) {
  const stepData = ONBOARDING_STEPS[0] || {};
  
  const headingText = stepData.headline || "NAADU";
  const nativeText = stepData.tamil || "நாடு";
  const subContentText = stepData.sub || "Walk to real places. Collect it.";
  const ctaText = stepData.cta || "BEGIN";

  return (
    <View style={s.screen}>
      <LinearGradient colors={['#0a0a16', '#06060a']} style={StyleSheet.absoluteFill} />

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
          <DotsIndicator total={2} current={stepIndex} />
          <TouchableOpacity style={s.btnOutline} onPress={onNext}>
            <Text style={s.btnOutlineText}>FINISH</Text>
          </TouchableOpacity>
        </View>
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

// ── STYLES ─────────────────────────────────────
const s = StyleSheet.create({
  root:   { flex: 1, backgroundColor: Colors.black },
  screen: { flex: 1 },
  hookContent: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
    alignItems: 'center',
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
  dot: {
    width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.fg3,
  },
  dotActive: {
    width: 18, borderRadius: 3, backgroundColor: Colors.gold,
  },
});