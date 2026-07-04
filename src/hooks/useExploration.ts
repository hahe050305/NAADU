// hooks/useExploration.ts
import { useState, useEffect, useRef, useCallback } from 'react';
import * as Location from 'expo-location';

export type ExplorationState = 'idle' | 'active' | 'claimed';

interface Point { lat: number; lng: number; }

export interface FloatingOli {
  id:  string;
  lat: number;
  lng: number;
}

interface UseExplorationReturn {
  state:          ExplorationState;
  distanceMoved:  number;
  threshold:      number;
  progress:       number;
  olisFound:      number;
  betaTarget:     number;
  isBetaDone:     boolean;
  floatingOli:    FloatingOli | null;
  startExplore:   () => void;
  resetExplore:   () => void;
}

const MOVE_THRESHOLD    = 8;     // total metres walked to claim
const BETA_TARGET        = 5;
const OLI_SPAWN_RADIUS   = 0.00008;
const MIN_STEP_METRES    = 0.7;   // Filters out ambient stationary room bounce noise

function distanceMetres(a: Point, b: Point): number {
  const R = 6371000;
  const dLat = (b.lat - a.lat) * Math.PI / 180;
  const dLng = (b.lng - a.lng) * Math.PI / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * Math.PI / 180) *
    Math.cos(b.lat * Math.PI / 180) *
    Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

function spawnOli(userLat: number, userLng: number): FloatingOli {
  const angle  = Math.random() * 2 * Math.PI;
  const radius = OLI_SPAWN_RADIUS * (0.8 + Math.random() * 0.4);
  return {
    id:  `oli-${Date.now()}`,
    lat: userLat + radius * Math.sin(angle),
    lng: userLng + radius * Math.cos(angle),
  };
}

export function useExploration(): UseExplorationReturn {
  const [state, setState]               = useState<ExplorationState>('idle');
  const [distanceMoved, setDistanceMoved] = useState(0);
  const [olisFound, setOlisFound]       = useState(0);
  const [floatingOli, setFloatingOli]   = useState<FloatingOli | null>(null);
  
  const lastPointRef                    = useRef<Point | null>(null);
  const cumulativeRef                   = useRef(0);
  const watchRef                        = useRef<Location.LocationSubscription | null>(null);
  const claimedRef                      = useRef(false);
  
  // Stabilization fuse parameters
  const isReadyRef                      = useRef(false);

  const startExplore = useCallback(async () => {
    if (watchRef.current) {
      await watchRef.current.remove();
      watchRef.current = null;
    }

    claimedRef.current = false;
    isReadyRef.current = false; // Arm the stabilization lock
    lastPointRef.current = null;
    cumulativeRef.current = 0;
    setDistanceMoved(0);
    setFloatingOli(null);
    setState('active');

    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });

    const userLat = pos.coords.latitude;
    const userLng = pos.coords.longitude;
    
    lastPointRef.current = { lat: userLat, lng: userLng };
    setFloatingOli(spawnOli(userLat, userLng));

    // FIXED: Give the device GPS chip 2 seconds to calm down before tracking starts
    setTimeout(() => {
      isReadyRef.current = true;
    }, 2000);

    watchRef.current = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.High,
        distanceInterval: 0.4,
        timeInterval: 1000,
      },
      pos => {
        if (claimedRef.current || !isReadyRef.current) {
          // While stabilization fuse is active, keep updating baseline coordinate anchors
          lastPointRef.current = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          return;
        }

        const current: Point = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };

        if (!lastPointRef.current) {
          lastPointRef.current = current;
          return;
        }

        const step = distanceMetres(lastPointRef.current, current);

        if (step >= MIN_STEP_METRES) {
          cumulativeRef.current += step;
          lastPointRef.current = current;
          setDistanceMoved(cumulativeRef.current);

          if (cumulativeRef.current >= MOVE_THRESHOLD) {
            claimedRef.current = true;
            watchRef.current?.remove();
            watchRef.current = null;
            setFloatingOli(null);
            setOlisFound(prev => prev + 1);
            setState('claimed');
          }
        }
      }
    );
  }, []);

  const resetExplore = useCallback(() => {
    if (watchRef.current) {
      watchRef.current.remove();
      watchRef.current = null;
    }
    isReadyRef.current = false;
    lastPointRef.current = null;
    cumulativeRef.current = 0;
    setDistanceMoved(0);
    setFloatingOli(null);
    setState('idle');
  }, []);

  useEffect(() => {
    return () => { 
      if (watchRef.current) watchRef.current.remove();
    };
  }, []);

  const progress = Math.min(100, Math.round((distanceMoved / MOVE_THRESHOLD) * 100));

  return {
    state,
    distanceMoved,
    threshold:   MOVE_THRESHOLD,
    progress,
    olisFound,
    betaTarget:  BETA_TARGET,
    isBetaDone:  olisFound >= BETA_TARGET,
    floatingOli,
    startExplore,
    resetExplore,
  };
}