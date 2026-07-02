// components/ExploreButton.tsx
// Only rendered during the 5-Oli beta tutorial. Simple, single-purpose.

import React, { useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Animated, Easing,
} from 'react-native';
import { Colors, Radius, FontSize } from '../constants/theme';
import { ExplorationState } from '../hooks/useExploration';

interface Props {
  state:      ExplorationState;
  progress:   number;
  olisFound:  number;
  betaTarget: number;
  onPress:    () => void;
}

export default function ExploreButton({
  state, progress, olisFound, betaTarget, onPress,
}: Props) {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const fillAnim  = useRef(new Animated.Value(0)).current;
  const glowAnim  = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    if (state === 'idle') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.04, duration: 1000, useNativeDriver: true, easing: Easing.inOut(Easing.ease) }),
          Animated.timing(pulseAnim, { toValue: 1,    duration: 1000, useNativeDriver: true, easing: Easing.inOut(Easing.ease) }),
        ])
      ).start();
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, { toValue: 1,   duration: 1200, useNativeDriver: true }),
          Animated.timing(glowAnim, { toValue: 0.3, duration: 1200, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [state]);

  useEffect(() => {
    Animated.timing(fillAnim, {
      toValue: progress / 100, duration: 400, useNativeDriver: false,
    }).start();
  }, [progress]);

  const fillWidth = fillAnim.interpolate({
    inputRange: [0, 1], outputRange: ['0%', '100%'],
  });

  return (
    <View style={s.wrap}>
      <View style={s.dotsRow}>
        {Array.from({ length: betaTarget }).map((_, i) => (
          <View key={i} style={[s.dot, i < olisFound && s.dotDone]}>
            <Text style={[s.dotText, i < olisFound && s.dotTextDone]}>
              {i < olisFound ? '✦' : '○'}
            </Text>
          </View>
        ))}
      </View>

      <Animated.View style={[s.btnWrap, { transform: [{ scale: pulseAnim }] }]}>
        <TouchableOpacity
          style={[s.btn, state === 'active' && s.btnActive]}
          onPress={onPress}
          disabled={state === 'active'}
          activeOpacity={0.85}
        >
          {state === 'active' && (
            <Animated.View style={[s.progressFill, { width: fillWidth }]} />
          )}

          <View style={s.btnLeft}>
            <Animated.Text style={[s.btnIcon, state === 'idle' && { opacity: glowAnim }]}>
              {state === 'idle' ? '✦' : '🔍'}
            </Animated.Text>
          </View>

          <View style={s.btnMid}>
            <Text style={[s.btnTitle, state === 'active' && s.btnTitleActive]}>
              {state === 'idle'   ? 'EXPLORE NOW' :
               state === 'active' ? 'WALK TOWARD THE OLI' : 'OLI ABSORBED!'}
            </Text>
            <Text style={[s.btnSub, state === 'active' && s.btnSubActive]}>
              {state === 'idle'
                ? `${olisFound}/${betaTarget} Oli collected · Tutorial`
                : state === 'active'
                ? `${progress}% · Keep moving toward the glow`
                : `${olisFound} of ${betaTarget} absorbed`}
            </Text>
          </View>
        </TouchableOpacity>
      </Animated.View>

      {state === 'idle' && (
        <Text style={s.hint}>
          An Oli will appear on the map · Walk toward it
        </Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', bottom: 90, left: 16, right: 16 },
  dotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 10 },
  dot: {
    width: 30, height: 30, borderRadius: 15, backgroundColor: Colors.surface,
    borderWidth: 1, borderColor: Colors.line, justifyContent: 'center', alignItems: 'center',
  },
  dotDone:     { backgroundColor: '#f0c04020', borderColor: Colors.gold },
  dotText:     { fontSize: 12, color: Colors.fg3 },
  dotTextDone: { color: Colors.gold },

  btnWrap: { borderRadius: Radius.lg, overflow: 'hidden' },
  btn: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.gold,
    borderRadius: Radius.lg, padding: 16, overflow: 'hidden', position: 'relative', gap: 12,
  },
  btnActive: { backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.gold },
  progressFill: { position: 'absolute', top: 0, left: 0, bottom: 0, backgroundColor: '#f0c04030' },
  btnLeft:  { zIndex: 1 },
  btnIcon:  { fontSize: 24, color: Colors.black },
  btnMid:   { flex: 1, zIndex: 1 },
  btnTitle: { fontSize: FontSize.sm, fontWeight: '800', color: Colors.black, letterSpacing: 1 },
  btnTitleActive: { color: Colors.gold },
  btnSub:   { fontSize: 10, color: '#00000080', marginTop: 2 },
  btnSubActive: { color: Colors.fg2 },
  hint: { fontSize: 10, color: Colors.fg3, textAlign: 'center', marginTop: 8 },
});