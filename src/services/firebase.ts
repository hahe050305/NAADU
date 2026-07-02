// services/firebase.ts
// Firebase initialisation + typed Firestore helpers
// Replace the config object with YOUR Firebase project values
// from: https://console.firebase.google.com → Project Settings

import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
  Timestamp,
  Firestore,
  Unsubscribe,
} from 'firebase/firestore';

// ─── YOUR CONFIG (fill these in) ──────────────────────────────
// Get from Firebase Console → Project Settings → Your apps → SDK snippet
const firebaseConfig = {
  apiKey:            process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain:        process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId:         process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket:     process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId:             process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

// ─── Init (safe for hot reload) ───────────────────────────────
let app: FirebaseApp;
if (!getApps().length) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApps()[0];
}

export const db: Firestore = getFirestore(app);

// ─── Firestore Collection References ─────────────────────────
// /players/{playerId}          → player location + stats
// /zones/{zoneId}/presences    → who is at this zone right now
// /zones/{zoneId}/whispers     → anonymous messages
// /surges/{zoneId}             → active surge events
// /auras/{playerId}_{zoneId}   → collected aura records

export const playersCol    = () => collection(db, 'players');
export const zoneCol       = (zoneId: string) => collection(db, 'zones', zoneId, 'presences');
export const whispersCol   = (zoneId: string) => collection(db, 'zones', zoneId, 'whispers');
export const surgesCol     = () => collection(db, 'surges');
export const aurasCol      = () => collection(db, 'auras');

// ─── Write: update player location ────────────────────────────
export async function updatePlayerLocation(
  playerId: string,
  lat: number,
  lng: number,
  nearZoneId?: string
) {
  await setDoc(doc(playersCol(), playerId), {
    lat,
    lng,
    nearZoneId: nearZoneId ?? null,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

// ─── Write: register presence at zone ─────────────────────────
export async function registerPresence(playerId: string, zoneId: string) {
  await setDoc(doc(zoneCol(zoneId), playerId), {
    playerId,
    zoneId,
    arrivedAt: serverTimestamp(),
    // Auto-expire presence older than 30 min in Cloud Function (future)
  });
}

// ─── Write: collect aura ──────────────────────────────────────
export async function collectAura(playerId: string, zoneId: string) {
  const id = `${playerId}_${zoneId}`;
  await setDoc(doc(aurasCol(), id), {
    playerId,
    zoneId,
    collectedAt: serverTimestamp(),
    visitCount: 1,         // Increment this in a Cloud Function later
  }, { merge: true });
}

// ─── Write: post whisper ──────────────────────────────────────
export async function postWhisper(zoneId: string, message: string) {
  const ref = doc(whispersCol(zoneId));
  await setDoc(ref, {
    message: message.slice(0, 60),   // Hard cap 60 chars
    zoneId,
    postedAt: serverTimestamp(),
  });
}

// ─── Types ────────────────────────────────────────────────────
export interface PlayerDoc {
  lat: number;
  lng: number;
  nearZoneId: string | null;
  updatedAt: Timestamp;
}

export interface WhisperDoc {
  message: string;
  zoneId: string;
  postedAt: Timestamp;
}

export interface AuraDoc {
  playerId: string;
  zoneId: string;
  collectedAt: Timestamp;
  visitCount: number;
}

export interface ZoneDoc {
  activeCount: number;
  isSurging?: boolean;
  totalVisits?: number;
}

export function subscribeToAllZones(
  onData: (zones: Record<string, ZoneDoc>) => void
): Unsubscribe {
  return onSnapshot(collection(db, 'zones'), snapshot => {
    const zones: Record<string, ZoneDoc> = {};
    snapshot.forEach(zoneDoc => {
      const data = zoneDoc.data() as Partial<ZoneDoc>;
      zones[zoneDoc.id] = {
        activeCount: data.activeCount ?? 0,
        isSurging: data.isSurging ?? false,
        totalVisits: data.totalVisits ?? 0,
      };
    });
    onData(zones);
  });
}

export function subscribeToZone(
  zoneId: string,
  onData: (zone: ZoneDoc | null) => void
): Unsubscribe {
  return onSnapshot(doc(db, 'zones', zoneId), snapshot => {
    if (!snapshot.exists()) {
      onData(null);
      return;
    }

    const data = snapshot.data() as Partial<ZoneDoc>;
    onData({
      activeCount: data.activeCount ?? 0,
      isSurging: data.isSurging ?? false,
      totalVisits: data.totalVisits ?? 0,
    });
  });
}
