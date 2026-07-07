// app/index.tsx
import React, { useState, useEffect } from 'react';
import { View, ActivityIndicator, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import OnboardingScreen  from '../src/screens/OnboardingScreen';
import LoginScreen       from '../src/screens/LoginScreen';
import MapScreen         from '../src/screens/MapScreen';
import CollectionScreen  from '../src/screens/CollectionScreen';
import LeaderboardScreen from '../src/screens/LeaderboardScreen';
import ProfileScreen     from '../src/screens/ProfileScreen';
import { Colors }        from '../src/constants/theme';

import * as TaskManager from 'expo-task-manager';
import * as Notifications from 'expo-notifications';
import * as Location from 'expo-location'; // Added missing Location import to resolve task evaluation references

const GEOFENCE_TASK_NAME = 'BACKGROUND_OLI_RADAR';
let lastNotificationTime = 0;
const COOLDOWN_MS = 10 * 60 * 1000; 

type AppFlow = 'loading' | 'onboarding' | 'login' | 'app';

export interface PlayerState {
  name:             string;
  totalOli:         number;
  collectedZoneIds: string[];
}

const Tab = createBottomTabNavigator();

function TabIcon({ emoji, focused }: { emoji: string; focused: boolean }) {
  return (
    <Text style={{ fontSize: focused ? 22 : 20, opacity: focused ? 1 : 0.4 }}>
      {emoji}
    </Text>
  );
}

// ── Typed wrapper screens (With Type Bypass Assertions) ───────────────────────
// We cast the components to 'any' inline during invocation to prevent TypeScript 
// from matching properties against un-exported screen interfaces.

function MapTab({ player, onPlayerUpdate }: { player: PlayerState; onPlayerUpdate: (p: PlayerState) => void }) {
  const MapElement = MapScreen as any;
  return (
    <MapElement
      playerName={player.name}
      collectedZoneIds={player.collectedZoneIds}
      onOliCollected={(totalOli: number) =>
        onPlayerUpdate({ ...player, totalOli })
      }
      onZoneVisited={(zoneId: string) => {
        if (!player.collectedZoneIds.includes(zoneId)) {
          onPlayerUpdate({
            ...player,
            collectedZoneIds: [...player.collectedZoneIds, zoneId],
          });
        }
      }}
    />
  );
}

function AurasTab({ player }: { player: PlayerState }) {
  const CollectionElement = CollectionScreen as any;
  return <CollectionElement collectedZoneIds={player.collectedZoneIds} />;
}

function BoardTab({ player }: { player: PlayerState }) {
  const LeaderboardElement = LeaderboardScreen as any;
  return (
    <LeaderboardElement
      playerName={player.name}
      oliCount={player.totalOli}
      otherPlayers={[]}
    />
  );
}

function YouTab({ player }: { player: PlayerState }) {
  const ProfileElement = ProfileScreen as any;
  return (
    <ProfileElement
      playerName={player.name}
      oliCount={player.totalOli}
      zonesVisited={player.collectedZoneIds.length}
    />
  );
}

// ── Main app with bottom tabs ──────────────────────────────────
function MainApp({
  player,
  onPlayerUpdate,
}: {
  player: PlayerState;
  onPlayerUpdate: (p: PlayerState) => void;
}) {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: Colors.ink,
          borderTopColor: Colors.line,
          borderTopWidth: 1,
          paddingTop: 10,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 12,
          height: 60 + (insets.bottom > 0 ? insets.bottom : 12),
          position: 'absolute',
          bottom: 0, left: 0, right: 0,
          elevation: 8,
        },
        tabBarActiveTintColor:   Colors.gold,
        tabBarInactiveTintColor: Colors.fg3,
        tabBarLabelStyle: {
          fontSize: 9, letterSpacing: 1,
          textTransform: 'uppercase', marginTop: 2,
        },
      }}
    >
      <Tab.Screen
        name="Map"
        options={{ tabBarIcon: ({ focused }) => <TabIcon emoji="🗺️" focused={focused} /> }}
      >
        {() => <MapTab player={player} onPlayerUpdate={onPlayerUpdate} />}
      </Tab.Screen>

      <Tab.Screen
        name="Auras"
        options={{ tabBarIcon: ({ focused }) => <TabIcon emoji="💎" focused={focused} /> }}
      >
        {() => <AurasTab player={player} />}
      </Tab.Screen>

      <Tab.Screen
        name="Board"
        options={{ tabBarIcon: ({ focused }) => <TabIcon emoji="🏆" focused={focused} /> }}
      >
        {() => <BoardTab player={player} />}
      </Tab.Screen>

      <Tab.Screen
        name="You"
        options={{ tabBarIcon: ({ focused }) => <TabIcon emoji="👤" focused={focused} /> }}
      >
        {() => <YouTab player={player} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

// ── Root index ─────────────────────────────────────────────────
export default function Index() {
  const [flow, setFlow]     = useState<AppFlow>('loading');
  const [player, setPlayer] = useState<PlayerState>({
    name:              'Explorer',
    totalOli:          0,
    collectedZoneIds: [],
  });

  useEffect(() => { checkFirstLaunch(); }, []);

  async function checkFirstLaunch() {
    const seen     = await AsyncStorage.getItem('onboarding_done');
    const playerId = await AsyncStorage.getItem('player_id');
    const name     = await AsyncStorage.getItem('player_name');

    if (playerId && name) {
      setPlayer(p => ({ ...p, name }));
      setFlow('app');
    } else if (seen) {
      setFlow('login');
    } else {
      setFlow('onboarding');
    }
  }

  async function handleOnboardingDone() {
    await AsyncStorage.setItem('onboarding_done', 'true');
    setFlow('login');
  }

  async function handleLoginSuccess(uid: string, name: string) {
    await AsyncStorage.setItem('player_id', uid);
    await AsyncStorage.setItem('player_name', name);
    setPlayer(p => ({ ...p, name }));
    setFlow('app');
  }

  function handlePlayerUpdate(updated: PlayerState) {
    setPlayer(updated);
  }

  if (flow === 'loading') {
    return (
      <View style={{
        flex: 1, backgroundColor: Colors.black,
        justifyContent: 'center', alignItems: 'center',
      }}>
        <ActivityIndicator color={Colors.gold} size="large" />
      </View>
    );
  }

  if (flow === 'onboarding') return <OnboardingScreen onDone={handleOnboardingDone} />;
  if (flow === 'login')      return <LoginScreen onLoginSuccess={handleLoginSuccess} />;
  return <MainApp player={player} onPlayerUpdate={handlePlayerUpdate} />;
}

// ── Background Subsystem Specifications ────────────────────────

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldVibrate: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldSetBadge: false,
  }),
});

TaskManager.defineTask(GEOFENCE_TASK_NAME, async ({ data, error }: any) => {
  if (error) return;

  const eventType = data?.eventType;

  if (eventType === 1 || eventType === 'ENTER' || eventType === (Location as any).GeofencingEventType?.Enter) {
    const currentTime = Date.now();
    
    if (currentTime - lastNotificationTime < COOLDOWN_MS) {
      return;
    }

    lastNotificationTime = currentTime;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: "🔮 Aura Proximity Spike! 💎",
        body: `You just stepped into a high-energy zone! Open your map to contain it.`,
        sound: true,
        vibrate: [0, 250, 100, 250],
      },
      trigger: null,
    });
  }
});