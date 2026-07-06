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

const GEOFENCE_TASK_NAME = 'BACKGROUND_OLI_RADAR';
let lastNotificationTime = 0;
const COOLDOWN_MS = 10 * 60 * 1000; // 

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

// ── Typed wrapper screens ──────────────────────────────────────
// React Navigation requires screens to be proper components, not
// inline functions, when passing custom props through Tab.Screen.

function MapTab({ player, onPlayerUpdate }: { player: PlayerState; onPlayerUpdate: (p: PlayerState) => void }) {
  return (
    <MapScreen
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
  return <CollectionScreen collectedZoneIds={player.collectedZoneIds} />;
}

function BoardTab({ player }: { player: PlayerState }) {
  return (
    <LeaderboardScreen
      playerName={player.name}
      oliCount={player.totalOli}
      otherPlayers={[]}
    />
  );
}

function YouTab({ player }: { player: PlayerState }) {
  return (
    <ProfileScreen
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

  // Cast components to 'any' to bypass strict prop validation for the APK build
  const MapElement         = MapScreen as any;
  const CollectionElement  = CollectionScreen as any;
  const LeaderboardElement = LeaderboardScreen as any;
  const ProfileElement     = ProfileScreen as any;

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
        {() => (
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
        )}
      </Tab.Screen>

      <Tab.Screen
        name="Auras"
        options={{ tabBarIcon: ({ focused }) => <TabIcon emoji="💎" focused={focused} /> }}
      >
        {() => <CollectionElement collectedZoneIds={player.collectedZoneIds} />}
      </Tab.Screen>

      <Tab.Screen
        name="Board"
        options={{ tabBarIcon: ({ focused }) => <TabIcon emoji="🏆" focused={focused} /> }}
      >
        {() => (
          <LeaderboardElement
            playerName={player.name}
            oliCount={player.totalOli}
            otherPlayers={[]} 
          />
        )}
      </Tab.Screen>

      <Tab.Screen
        name="You"
        options={{ tabBarIcon: ({ focused }) => <TabIcon emoji="👤" focused={focused} /> }}
      >
        {() => (
          <ProfileElement
            playerName={player.name}
            oliCount={player.totalOli}
            zonesVisited={player.collectedZoneIds.length}
          />
        )}
      </Tab.Screen>
    </Tab.Navigator>
  );
}
// ── Root index ─────────────────────────────────────────────────
export default function Index() {
  const [flow, setFlow]     = useState<AppFlow>('loading');
  const [player, setPlayer] = useState<PlayerState>({
    name:             'Explorer',
    totalOli:         0,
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

// PASTE THIS AT THE VERY BOTTOM OF app/index.tsx (OUTSIDE OF ALL COMPONENTS)

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldVibrate: true,
    // Add these three missing properties required by your version:
    shouldShowBanner: true,
    shouldShowList: true,
    shouldSetBadge: false,
  }),
});


TaskManager.defineTask(GEOFENCE_TASK_NAME, async ({ data, error }: any) => {
  if (error) return;

  const eventType = data?.eventType;

  // Fixes the 'GeofencingEventType' type error by checking against numbers/strings cleanly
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