import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { Colors, FontSize, Spacing, Radius } from '../constants/theme';
import { EnrichedZone } from '../hooks/useNearbyZones';

interface SurgeModalProps {
  zone: EnrichedZone | null;
  open: boolean;
  onClose: () => void;
  onGo: () => void;
}

export function SurgeModal({ zone, open, onClose, onGo }: SurgeModalProps) {
  const [seconds, setSeconds] = useState(22 * 60 + 47);

  useEffect(() => {
    if (!open) return;
    setSeconds(22 * 60 + 47);
    const timer = setInterval(() => setSeconds(s => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [open]);

  if (!zone) return null;

  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secondsLeft = String(seconds % 60).padStart(2, '0');

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View style={sm.overlay}>
        <View style={sm.sheet}>
          <View style={sm.handle} />
          <Text style={sm.emoji}>!</Text>
          <Text style={sm.title}>Zone Surging</Text>
          <Text style={sm.zone}>{zone.name}</Text>
          <Text style={sm.desc}>
            A rare Aura has appeared.{'\n'}Get there before the surge ends.
          </Text>
          <Text style={sm.timer}>{minutes}:{secondsLeft}</Text>
          <TouchableOpacity style={sm.goBtn} onPress={onGo}>
            <Text style={sm.goBtnText}>Head There Now -&gt;</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose}>
            <Text style={sm.skip}>Maybe later</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const sm = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: '#06060af0',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#0e0005',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: '#ff446620',
    padding: Spacing.lg,
    paddingBottom: 48,
    alignItems: 'center',
  },
  handle: { width: 36, height: 4, backgroundColor: Colors.fg3, borderRadius: 2, marginBottom: 24 },
  emoji: { fontSize: 52, marginBottom: 8 },
  title: { fontSize: FontSize.xxl, fontWeight: '900', color: Colors.rose, letterSpacing: 4, marginBottom: 4 },
  zone: { fontSize: FontSize.lg, fontWeight: '600', color: Colors.fg, marginBottom: 8 },
  desc: { fontSize: FontSize.sm, color: Colors.fg2, textAlign: 'center', lineHeight: 20, marginBottom: 4 },
  timer: {
    fontSize: 56,
    fontWeight: '900',
    color: Colors.rose,
    letterSpacing: 6,
    textShadowColor: Colors.rose,
    textShadowRadius: 20,
    textShadowOffset: { width: 0, height: 0 },
    marginVertical: 16,
  },
  goBtn: {
    width: '100%',
    padding: 17,
    backgroundColor: Colors.rose,
    borderRadius: Radius.md,
    alignItems: 'center',
    marginBottom: 14,
  },
  goBtnText: { fontSize: FontSize.base, fontWeight: '700', color: 'white', letterSpacing: 2 },
  skip: { fontSize: FontSize.sm, color: Colors.fg3 },
});
