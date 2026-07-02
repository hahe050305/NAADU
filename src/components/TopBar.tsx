import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, FontSize, Spacing } from '../constants/theme';

interface TopBarProps {
  playerName: string;
  auraCount: number;
}

export default function TopBar({ auraCount }: TopBarProps) {
  return (
    <View style={s.bar}>
      <Text style={s.brand}>NAADU</Text>
      <View style={s.auraPill}>
        <View style={s.auraDot} />
        <Text style={s.auraText}>{auraCount} Aura</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  brand: {
    fontSize: FontSize.xxl,
    fontWeight: '900',
    color: Colors.gold,
    letterSpacing: 5,
  },
  auraPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  auraDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.gold,
  },
  auraText: {
    fontSize: FontSize.xs,
    color: Colors.gold,
    fontWeight: '600',
  },
});
