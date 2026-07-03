import React, { useImperativeHandle, useRef } from 'react';
import { StyleSheet, View, ViewStyle, Platform } from 'react-native';
import MapView, { Marker, Circle, UrlTile } from 'react-native-maps';

export interface MapRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

interface LocalMapViewProps {
  style?: ViewStyle;
  initialRegion: MapRegion;
  showsUserLocation?: boolean;
  userLocation?: { lat: number; lng: number } | null;
  children?: React.ReactNode;
}

export interface LocalMapViewHandle {
  animateToRegion: (region: MapRegion, duration?: number) => void;
}

const LocalMapViewRoot = React.forwardRef<LocalMapViewHandle, LocalMapViewProps>(
  function LocalMapView({ style, initialRegion, showsUserLocation, children }, ref) {
    const mapRef = useRef<MapView>(null);

    useImperativeHandle(ref, () => ({
      animateToRegion: (nextRegion: MapRegion, duration = 600) => {
        mapRef.current?.animateToRegion(nextRegion, duration);
      },
    }));

    return (
      <View style={[styles.container, style]}>
        <MapView
  ref={mapRef}
  style={StyleSheet.absoluteFillObject}
  initialRegion={initialRegion}
  // Change "none" to "standard" but keep shouldReplaceMapContent on the UrlTile
  mapType="standard" 
  showsUserLocation={showsUserLocation}
  showsMyLocationButton={false}
  showsCompass={true}
>
  <UrlTile
    urlTemplate="https://c.tile.openstreetmap.org/{z}/{x}/{y}.png"
    maximumZ={19}
    tileSize={256}
    shouldReplaceMapContent={true} // This overlays OSM and completely hides Google Maps tiles underneath
  />

  {children}
</MapView>
      </View>
    );
  }
);

// Map Marker Adapter Link
interface MarkerProps {
  coordinate: { latitude: number; longitude: number };
  onPress?: () => void;
  anchor?: { x: number; y: number };
  children: React.ReactNode;
}

function MapMarkerWrapper({ coordinate, onPress, anchor = { x: 0.5, y: 0.5 }, children }: MarkerProps) {
  return (
    <Marker coordinate={coordinate} onPress={onPress} anchor={anchor}>
      {children}
    </Marker>
  );
}

// Map Circle Geometric Adapter Link
interface CircleProps {
  center: { latitude: number; longitude: number };
  radius: number;
  fillColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
}

function MapCircleWrapper({ center, radius, fillColor, strokeColor, strokeWidth }: CircleProps) {
  return (
    <Circle
      center={center}
      radius={radius}
      fillColor={fillColor}
      strokeColor={strokeColor}
      strokeWidth={strokeWidth}
    />
  );
}

type LocalMapViewComponent = typeof LocalMapViewRoot & {
  Marker: typeof MapMarkerWrapper;
  Circle: typeof MapCircleWrapper;
};

const LocalMapView = LocalMapViewRoot as LocalMapViewComponent;
LocalMapView.Marker = MapMarkerWrapper;
LocalMapView.Circle = MapCircleWrapper;

export default LocalMapView;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
});