// Local map canvas — GPS markers on a dark grid, no Google Maps / tile API.

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { MapRegion, MapSize, projectLatLng, metresPerPixel } from '../utils/mapProjection';

interface MapContextValue {
  region: MapRegion;
  size: MapSize;
}

const MapContext = createContext<MapContextValue | null>(null);

function useMapContext(): MapContextValue {
  const ctx = useContext(MapContext);
  if (!ctx) throw new Error('LocalMapView child must be used inside LocalMapView');
  return ctx;
}

export interface LocalMapViewHandle {
  animateToRegion: (region: MapRegion, duration?: number) => void;
}

interface LocalMapViewProps {
  style?: ViewStyle;
  initialRegion: MapRegion;
  showsUserLocation?: boolean;
  userLocation?: { lat: number; lng: number } | null;
  children?: React.ReactNode;
}

interface MarkerProps {
  coordinate: { latitude: number; longitude: number };
  onPress?: () => void;
  anchor?: { x: number; y: number };
  children: React.ReactNode;
}

interface CircleProps {
  center: { latitude: number; longitude: number };
  radius: number;
  fillColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
}

function lerpRegion(from: MapRegion, to: MapRegion, t: number): MapRegion {
  return {
    latitude: from.latitude + (to.latitude - from.latitude) * t,
    longitude: from.longitude + (to.longitude - from.longitude) * t,
    latitudeDelta: from.latitudeDelta + (to.latitudeDelta - from.latitudeDelta) * t,
    longitudeDelta: from.longitudeDelta + (to.longitudeDelta - from.longitudeDelta) * t,
  };
}

function Marker({ coordinate, onPress, anchor = { x: 0.5, y: 0.5 }, children }: MarkerProps) {
  const { region, size } = useMapContext();
  const point = projectLatLng(coordinate.latitude, coordinate.longitude, region, size);

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={[
        styles.markerWrap,
        {
          left: point.x,
          top: point.y,
          transform: [{ translateX: -24 * anchor.x }, { translateY: -24 * anchor.y }],
        },
      ]}
    >
      {children}
    </TouchableOpacity>
  );
}

function Circle({
  center,
  radius,
  fillColor = '#ffffff10',
  strokeColor = '#ffffff30',
  strokeWidth = 1,
}: CircleProps) {
  const { region, size } = useMapContext();
  const point = projectLatLng(center.latitude, center.longitude, region, size);
  const diameter = Math.max((radius / metresPerPixel(region, size.height)) * 2, 8);

  return (
    <View
      pointerEvents="none"
      style={[
        styles.circle,
        {
          left: point.x - diameter / 2,
          top: point.y - diameter / 2,
          width: diameter,
          height: diameter,
          borderRadius: diameter / 2,
          backgroundColor: fillColor,
          borderColor: strokeColor,
          borderWidth: strokeWidth,
        },
      ]}
    />
  );
}

function UserLocationDot({ lat, lng }: { lat: number; lng: number }) {
  const { region, size } = useMapContext();
  const point = projectLatLng(lat, lng, region, size);
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1200, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1200, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [pulse]);

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.2] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] });

  return (
    <View pointerEvents="none" style={[styles.userWrap, { left: point.x, top: point.y }]}>
      <Animated.View
        style={[
          styles.userPulse,
          { opacity: ringOpacity, transform: [{ scale: ringScale }] },
        ]}
      />
      <View style={styles.userCore} />
    </View>
  );
}

function GridOverlay() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: 7 }).map((_, i) => (
        <View
          key={`v-${i}`}
          style={[styles.gridLine, { left: `${(i + 1) * 12.5}%`, width: 1, height: '100%' }]}
        />
      ))}
      {Array.from({ length: 5 }).map((_, i) => (
        <View
          key={`h-${i}`}
          style={[styles.gridLine, { top: `${(i + 1) * 16.6}%`, height: 1, width: '100%' }]}
        />
      ))}
    </View>
  );
}

const LocalMapViewRoot = React.forwardRef<LocalMapViewHandle, LocalMapViewProps>(
  function LocalMapView(
    { style, initialRegion, showsUserLocation, userLocation, children },
    ref,
  ) {
    const [size, setSize] = useState<MapSize>({ width: 0, height: 0 });
    const [region, setRegion] = useState<MapRegion>(initialRegion);
    const regionRef = useRef(region);
    const animRef = useRef<Animated.CompositeAnimation | null>(null);

    regionRef.current = region;

    const animateToRegion = useCallback((next: MapRegion, duration = 600) => {
      animRef.current?.stop();

      if (duration <= 0) {
        setRegion(next);
        return;
      }

      const from = regionRef.current;
      const progress = new Animated.Value(0);
      animRef.current = Animated.timing(progress, {
        toValue: 1,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      });

      const listener = progress.addListener(({ value }) => {
        setRegion(lerpRegion(from, next, value));
      });

      animRef.current.start(({ finished }) => {
        progress.removeListener(listener);
        if (finished) setRegion(next);
      });
    }, []);

    useImperativeHandle(ref, () => ({ animateToRegion }), [animateToRegion]);

    const contextValue = useMemo<MapContextValue>(
      () => ({ region, size }),
      [region, size],
    );

    const onLayout = (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      setSize({ width, height });
    };

    return (
      <View style={[styles.canvas, style]} onLayout={onLayout}>
        <MapContext.Provider value={contextValue}>
          <GridOverlay />
          {size.width > 0 && (
            <>
              {children}
              {showsUserLocation && userLocation && (
                <UserLocationDot lat={userLocation.lat} lng={userLocation.lng} />
              )}
            </>
          )}
        </MapContext.Provider>
      </View>
    );
  },
);

type LocalMapViewComponent = typeof LocalMapViewRoot & {
  Marker: typeof Marker;
  Circle: typeof Circle;
};

const LocalMapView = LocalMapViewRoot as LocalMapViewComponent;
LocalMapView.Marker = Marker;
LocalMapView.Circle = Circle;

export default LocalMapView;

const styles = StyleSheet.create({
  canvas: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#0e0e1a',
  },
  gridLine: {
    position: 'absolute',
    backgroundColor: '#ffffff08',
  },
  markerWrap: {
    position: 'absolute',
    zIndex: 3,
  },
  circle: {
    position: 'absolute',
    zIndex: 1,
  },
  userWrap: {
    position: 'absolute',
    width: 24,
    height: 24,
    marginLeft: -12,
    marginTop: -12,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
  },
  userPulse: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#4da6ff55',
  },
  userCore: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#4da6ff',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
});
