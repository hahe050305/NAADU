// screens/LoginScreen.tsx
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  TextInput, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, FontSize, Spacing, Radius } from '../constants/theme';

interface Props {
  onLoginSuccess: (uid: string, name: string) => void;
}

export default function LoginScreen({ onLoginSuccess }: Props) {
  const [name, setName]       = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  async function handleEnter() {
    if (name.trim().length < 2) {
      setError('Enter at least 2 characters');
      return;
    }
    setLoading(true);
    await new Promise(r => setTimeout(r, 600));
    onLoginSuccess('demo-' + Date.now(), name.trim());
  }

  return (
    <KeyboardAvoidingView
      style={s.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <LinearGradient colors={['#0a0a16', '#06060a']} style={StyleSheet.absoluteFill} />

      <View style={s.content}>
        <Text style={s.wordmark}>NAADU</Text>
        <Text style={s.wordmarkTamil}>நாடு</Text>

        <View style={s.card}>
          <Text style={s.cardLabel}>GET STARTED</Text>
          <Text style={s.cardHeadline}>
            Enter your name{'\n'}
            <Text style={{ color: Colors.gold }}>to own the city</Text>
          </Text>

          <TextInput
            style={s.input}
            placeholder="Your name"
            placeholderTextColor={Colors.fg3}
            value={name}
            onChangeText={t => { setName(t); setError(''); }}
            autoFocus
            maxLength={20}
            returnKeyType="done"
            onSubmitEditing={handleEnter}
          />

          {error ? <Text style={s.error}>{error}</Text> : null}

          <TouchableOpacity
            style={[s.btnGold, loading && { opacity: 0.6 }]}
            onPress={handleEnter}
            disabled={loading}
          >
            {loading
              ? <ActivityIndicator color={Colors.black} />
              : <Text style={s.btnGoldText}>ENTER THE CITY</Text>
            }
          </TouchableOpacity>

          <Text style={s.hint}>
            Free to play. No signup needed.
          </Text>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root:    { flex: 1, backgroundColor: Colors.black },
  content: { flex: 1, padding: Spacing.lg, justifyContent: 'center' },
  wordmark: {
    fontSize: 52, fontWeight: '900', color: Colors.gold,
    letterSpacing: 10, textAlign: 'center',
  },
  wordmarkTamil: {
    fontSize: 16, color: '#f0c04060', letterSpacing: 4,
    textAlign: 'center', marginBottom: 40, fontWeight: '300',
  },
  card: {
    backgroundColor: Colors.surface,
    borderWidth: 1, borderColor: Colors.line,
    borderRadius: Radius.xl, padding: Spacing.lg,
  },
  cardLabel: {
    fontSize: FontSize.xs, color: Colors.gold,
    letterSpacing: 4, marginBottom: 12,
  },
  cardHeadline: {
    fontSize: 26, fontWeight: '700', color: Colors.fg,
    lineHeight: 32, marginBottom: 24,
  },
  input: {
    backgroundColor: Colors.card,
    borderWidth: 1, borderColor: Colors.line,
    borderRadius: Radius.md, paddingHorizontal: 16,
    height: 54, fontSize: FontSize.lg,
    color: Colors.fg, marginBottom: 16, letterSpacing: 1,
  },
  btnGold: {
    backgroundColor: Colors.gold, borderRadius: Radius.md,
    paddingVertical: 16, alignItems: 'center', marginBottom: 16,
  },
  btnGoldText: {
    fontSize: FontSize.base, fontWeight: '700',
    color: Colors.black, letterSpacing: 2,
  },
  error: { fontSize: FontSize.xs, color: Colors.rose, marginBottom: 12 },
  hint:  { fontSize: FontSize.xs, color: Colors.fg3, textAlign: 'center' },
});