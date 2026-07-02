// hooks/useLocation.ts
// Manages GPS permission + real-time location updates
// Updates every 5 seconds while app is in foreground

import { useState, useEffect, useRef } from 'react';
import * as Location from 'expo-location';
import { AppState, AppStateStatus } from 'react-native';

export interface PlayerLocation {
  lat: number;
  lng: number;
  accuracy: number;     // metres — lower is better
  heading?: number;     // degrees — for direction arrow
  timestamp: number;
}

export type UserLocation = PlayerLocation;

interface UseLocationResult {
  location: PlayerLocation | null;
  error: string | null;
  permissionGranted: boolean;
  isLoading: boolean;
}

const UPDATE_INTERVAL_MS = 5000;   // 5 seconds

export function useLocation(): UseLocationResult {
  const [location, setLocation]               = useState<PlayerLocation | null>(null);
  const [error, setError]                     = useState<string | null>(null);
  const [permissionGranted, setPermission]    = useState(false);
  const [isLoading, setIsLoading]             = useState(true);
  const watchRef                              = useRef<Location.LocationSubscription | null>(null);
  const appState                              = useRef<AppStateStatus>(AppState.currentState);

  async function requestAndWatch() {
    setIsLoading(true);
    setError(null);

    // 1. Request permission
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      setError('Location permission denied. Please enable in Settings.');
      setPermission(false);
      setIsLoading(false);
      return;
    }
    setPermission(true);

    // 2. Get one-shot location immediately
    try {
      const initial = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLocation({
        lat:       initial.coords.latitude,
        lng:       initial.coords.longitude,
        accuracy:  initial.coords.accuracy ?? 99,
        heading:   initial.coords.heading   ?? undefined,
        timestamp: initial.timestamp,
      });
    } catch (e) {
      console.warn('[Location] Initial fix failed:', e);
    }

    // 3. Start continuous watch
    watchRef.current = await Location.watchPositionAsync(
      {
        accuracy:           Location.Accuracy.Balanced,
        timeInterval:       UPDATE_INTERVAL_MS,
        distanceInterval:   10,  // Only update if moved 10m+
      },
      (pos) => {
        setLocation({
          lat:       pos.coords.latitude,
          lng:       pos.coords.longitude,
          accuracy:  pos.coords.accuracy ?? 99,
          heading:   pos.coords.heading  ?? undefined,
          timestamp: pos.timestamp,
        });
        setIsLoading(false);
      }
    );

    setIsLoading(false);
  }

  // Stop GPS when app goes to background (battery saving)
  function handleAppStateChange(nextState: AppStateStatus) {
    if (appState.current === 'active' && nextState.match(/inactive|background/)) {
      watchRef.current?.remove();
      watchRef.current = null;
    }
    if (appState.current.match(/inactive|background/) && nextState === 'active') {
      requestAndWatch();
    }
    appState.current = nextState;
  }

  useEffect(() => {
    requestAndWatch();
    const sub = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      watchRef.current?.remove();
      sub.remove();
    };
  }, []);

  return { location, error, permissionGranted, isLoading };
}
