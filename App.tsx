import React, { useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import * as Location from 'expo-location';
// Import our isolated spawning function
import { spawnOlisOnTheFly } from './src/services/ExplorationService';

export default function App() {
  const [isSpawning, setIsSpawning] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Tap button to scatter magic Olis nearby');

  const handleSpawnTest = async () => {
    try {
      setIsSpawning(true);
      setStatusMessage('Fetching your exact current location...');

      // 1. Get the current position of the device
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced
      });
      
      const { latitude, longitude } = location.coords;
      setStatusMessage(`Spawning Olis around: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}...`);

      // 2. Fire our dynamic generation function to scatter 10 unique Olis in Supabase
      const newOlis = await spawnOlisOnTheFly(latitude, longitude, 10);

      if (newOlis && newOlis.length > 0) {
        setStatusMessage(`✨ Success! 10 dynamic Olis saved to Supabase! Check your dashboard.`);
      } else {
        setStatusMessage('❌ Spawning failed. Check your console logs.');
      }
    } catch (error) {
      console.error(error);
      setStatusMessage('❌ Error occurred while getting location or connecting.');
    } finally {
      setIsSpawning(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* --- Keep all your existing feature layouts right here untouched --- */}
      
      {/* TEMPORARY ADMIN SEEDING PANEL */}
      <View style={styles.adminPanel}>
        <Text style={styles.statusText}>{statusMessage}</Text>
        
        <TouchableOpacity 
          style={[styles.button, isSpawning && styles.disabledButton]} 
          onPress={handleSpawnTest}
          disabled={isSpawning}
        >
          {isSpawning ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.buttonText}>🔮 Spawn 10 Hidden Olis</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  adminPanel: {
    position: 'absolute',
    bottom: 40,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    alignItems: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  statusText: {
    fontSize: 14,
    color: '#333',
    marginBottom: 12,
    textAlign: 'center',
    fontWeight: '500',
  },
  button: {
    backgroundColor: '#6200ee',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    width: '100%',
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#9c27b0',
    opacity: 0.6,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});