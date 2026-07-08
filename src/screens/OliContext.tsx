import React, { createContext, useState, useContext } from 'react';

interface Zone {
  id: bigint | string;
  name: string;
  rarity: string;
  emoji: string;
  description: string;
}

interface OliContextType {
  collectedZoneIds: string[];
  collectedZones: Zone[];
  totalOliCount: number;
  rareCount: number;
  legendaryCount: number;
  claimAura: (zoneOrId: Zone | string | number) => void;
}

const OliContext = createContext<OliContextType | undefined>(undefined);

export const OliProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [collectedZones, setCollectedZones] = useState<Zone[]>([]);
  const [collectedZoneIds, setCollectedZoneIds] = useState<string[]>([]);
  
  // Computed stats derived instantly with structural fallbacks to avoid lowercase errors
  const totalOliCount = collectedZones.length;
  const rareCount = collectedZones.filter(z => (z?.rarity || '').toLowerCase() === 'rare').length;
  const legendaryCount = collectedZones.filter(z => (z?.rarity || '').toLowerCase() === 'legendary').length;

  const claimAura = (zoneOrId: Zone | string | number) => {
    if (!zoneOrId) {
      console.warn("⚠️ OliContext: claimAura was invoked with an empty payload.");
      return;
    }

    let stringId = '';
    let zoneObject: Zone | null = null;

    // Detect if the caller sent a raw ID or a full Zone structure object
    if (typeof zoneOrId === 'object' && zoneOrId !== null && 'id' in zoneOrId) {
      zoneObject = zoneOrId as Zone;
      stringId = zoneOrId.id.toString();
    } else {
      // It's a raw primitive string or number identifier passed directly
      stringId = zoneOrId.toString();
    }

    const cleanIdStr = stringId.trim();
    
    // Prevent double collection duplicates
    if (collectedZoneIds.includes(cleanIdStr)) {
      return;
    }

    // Fallback stub if a full zone structure wasn't provided but state sync requires it
    const finalZoneRecord: Zone = zoneObject || {
      id: cleanIdStr,
      name: 'Syncing Aura Checkpoint...',
      rarity: 'common',
      emoji: '✨',
      description: 'Active persistent spatial checkpoint.'
    };

    // 1. Update local global states instantly across all active views safely
    setCollectedZoneIds(prev => [...prev, cleanIdStr]);
    setCollectedZones(prev => [...prev, finalZoneRecord]);

    // 2. 🛰️ [Optional] Fire and forget your Supabase/Backend update query here:
    /*
    supabase
      .from('user_collections')
      .insert([{ zone_id: cleanIdStr }])
      .then(({ error }) => { if (error) console.error("DB Sync failed:", error); });
    */
  };

  return (
    <OliContext.Provider value={{
      collectedZoneIds,
      collectedZones,
      totalOliCount,
      rareCount,
      legendaryCount,
      claimAura
    }}>
      {children}
    </OliContext.Provider>
  );
};

export const useOli = () => {
  const context = useContext(OliContext);
  if (!context) throw new Error('useOli must be used within an OliProvider');
  return context;
};