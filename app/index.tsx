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

type AppFlow = 'loading' | 'onboarding' | 'login' | 'app';

export interface PlayerState {
  name:             string;
  totalOli:         number;   // includes beta + real zone Oli
  collectedZoneIds: string[]; // REAL zones actually visited
}

const Tab = createBottomTabNavigator();

function TabIcon({ emoji, focused }: { emoji: string; focused: boolean }) {
  return (
    <Text style={{ fontSize: focused ? 22 : 20, opacity: focused ? 1 : 0.4 }}>
      {emoji}
    </Text>
  );
}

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
        {/* FIX: Avoid passing raw navigation props. Pass only what MapScreen explicitly requires */}
        {() => (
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
        )}
      </Tab.Screen>

      <Tab.Screen
        name="Auras"
        options={{ tabBarIcon: ({ focused }) => <TabIcon emoji="💎" focused={focused} /> }}
      >
        {/* FIX: Cleared extra props injection constraint */}
        {() => <CollectionScreen collectedZoneIds={player.collectedZoneIds} />}
      </Tab.Screen>

      <Tab.Screen
        name="Board"
        options={{ tabBarIcon: ({ focused }) => <TabIcon emoji="🏆" focused={focused} /> }}
      >
        {/* FIX: Changed property back to expected playerName signature to clear the type error */}
        {() => (
          <LeaderboardScreen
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
        {/* FIX: Clean data alignment mapping without passing unwanted navigation objects */}
        {() => (
          <ProfileScreen
            playerName={player.name}
            oliCount={player.totalOli}
            zonesVisited={player.collectedZoneIds.length}
          />
        )}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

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
    const localOli = await AsyncStorage.getItem('player_oli_count');
    const localZones = await AsyncStorage.getItem('player_collected_zones');

    if (playerId && name) {
      setPlayer({
        name,
        totalOli: localOli ? parseInt(localOli, 10) : 0,
        collectedZoneIds: localZones ? JSON.parse(localZones) : [],
      });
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

  async function handlePlayerUpdate(updated: PlayerState) {
    setPlayer(updated);
    try {
      await AsyncStorage.setItem('player_oli_count', updated.totalOli.toString());
      await AsyncStorage.setItem('player_collected_zones', JSON.stringify(updated.collectedZoneIds));
    } catch (e) {
      console.warn("Storage sync failed:", e);
    }
  }

  if (flow === 'loading') {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.black,
        justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator color={Colors.gold} size="large" />
      </View>
    );
  }

  if (flow === 'onboarding') return <OnboardingScreen onDone={handleOnboardingDone} />;
  if (flow === 'login')      return <LoginScreen onLoginSuccess={handleLoginSuccess} />;

  return <MainApp player={player} onPlayerUpdate={handlePlayerUpdate} />;
}