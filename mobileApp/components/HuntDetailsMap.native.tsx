import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Camera, GeoJSONSource, Layer, Map, Marker } from '@maplibre/maplibre-react-native';
import type { GeoJSONSourceProps } from '@maplibre/maplibre-react-native';
import { waypointType } from '@/src/huntDetails';
import type { HuntCoordinate, HuntDetails, HuntWaypoint } from '@/src/huntDetails';
import { MAP_STYLES } from '@/src/mapStyles';
import { useAppTheme } from '@/src/theme';
import { MapFeatureDetails } from './MapFeatureDetails';
import type { DetailField } from './MapFeatureDetails';

type MapProps = {
  hunt: HuntDetails;
  onInteracting: (interacting: boolean) => void;
};

type Endpoint = 'start' | 'end' | 'pin';

function MapSymbol({ kind }: { kind: Endpoint }) {
  const { colors } = useAppTheme();
  const symbol = {
    start: { glyph: '▶', fill: colors.success, ink: colors.successForeground },
    end: { glyph: '■', fill: colors.destructive, ink: colors.destructiveForeground },
    pin: { glyph: '◆', fill: colors.warning, ink: colors.warningForeground },
  }[kind];

  return (
    <View style={[layout.symbol, { backgroundColor: symbol.fill, borderColor: colors.markerBorder }]}>
      <Text accessible={false} style={[layout.glyph, { color: symbol.ink }]}>{symbol.glyph}</Text>
    </View>
  );
}

function initialView(points: HuntCoordinate[]) {
  const first = points[0];
  if (!first) return null;
  let [west, south] = first;
  let [east, north] = first;
  for (const [longitude, latitude] of points) {
    west = Math.min(west, longitude);
    south = Math.min(south, latitude);
    east = Math.max(east, longitude);
    north = Math.max(north, latitude);
  }

  if (west === east && south === north) return { center: first, zoom: 16 };
  const bounds: [number, number, number, number] = [west, south, east, north];
  return { bounds, padding: { top: 48, right: 48, bottom: 48, left: 48 } };
}

export function HuntDetailsMap({ hunt, onInteracting }: MapProps) {
  const { colors, styles } = useAppTheme();
  const [selection, setSelection] = useState<HuntWaypoint | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const pins = useMemo(() => (hunt.waypoints ?? []).flatMap(waypoint =>
    waypoint.coordinate ? [{ ...waypoint, coordinate: waypoint.coordinate }] : []
  ), [hunt.waypoints]);

  const view = useMemo(() => initialView([
    ...(hunt.route ?? []),
    ...(hunt.start ? [hunt.start] : []),
    ...(hunt.end ? [hunt.end] : []),
    ...pins.map(pin => pin.coordinate),
  ]), [hunt.route, hunt.start, hunt.end, pins]);
  const line = useMemo<GeoJSONSourceProps['data'] | null>(() => hunt.route ? {
    type: 'Feature',
    properties: {},
    geometry: { type: 'LineString', coordinates: hunt.route },
  } : null, [hunt.route]);

  useEffect(() => {
    if (!view || status !== 'loading') return;
    const timer = setTimeout(() => setStatus('error'), 20000);
    return () => clearTimeout(timer);
  }, [attempt, status, view]);

  if (!view) return <Text style={styles.sub}>No map locations are available for this hunt.</Text>;

  const fields: DetailField[] = [];
  if (selection?.kind) fields.push({ label: 'Type', value: waypointType(selection.kind) });
  if (selection?.notes) fields.push({ label: 'Notes', value: selection.notes });
  const sameEndpoint = hunt.start && hunt.end && hunt.start[0] === hunt.end[0] && hunt.start[1] === hunt.end[1];

  return (
    <View style={layout.section}>
      <View
        style={styles.mapFrame}
        onTouchStart={() => onInteracting(true)}
        onTouchEnd={event => { if (!event.nativeEvent.touches.length) onInteracting(false); }}
        onTouchCancel={() => onInteracting(false)}
      >
        <Map
          key={attempt}
          style={styles.mapFill}
          mapStyle={MAP_STYLES[0].mapStyle}
          androidView="texture"
          dragPan touchZoom doubleTapZoom compass scaleBar attribution
          onDidFinishLoadingMap={() => setStatus('ready')}
          onDidFinishRenderingMapFully={() => setStatus('ready')}
          onDidFailLoadingMap={() => { setStatus('error'); onInteracting(false); }}
        >
          <Camera initialViewState={view} minZoom={2} maxZoom={19} />
          {line ? (
            <GeoJSONSource id="hunt-recorded-route" data={line}>
              <Layer id="hunt-recorded-route-halo" type="line" layout={{ 'line-cap': 'round', 'line-join': 'round' }}
                paint={{ 'line-color': colors.markerBorder, 'line-width': 7 }} />
              <Layer id="hunt-recorded-route-line" type="line" layout={{ 'line-cap': 'round', 'line-join': 'round' }}
                paint={{ 'line-color': colors.ring, 'line-width': 4 }} />
            </GeoJSONSource>
          ) : null}
          {hunt.start ? <Marker id="hunt-start" lngLat={hunt.start} accessibilityLabel="Hunt start"
            offset={sameEndpoint ? [-17, 0] : undefined}><MapSymbol kind="start" /></Marker> : null}
          {hunt.end ? <Marker id="hunt-end" lngLat={hunt.end} accessibilityLabel="Hunt end"
            offset={sameEndpoint ? [17, 0] : undefined}><MapSymbol kind="end" /></Marker> : null}
          {pins.map(pin => (
            <Marker key={pin.id} id={`waypoint-${pin.id}`} lngLat={pin.coordinate}
              accessibilityRole="button" accessibilityLabel={pin.label}
              onPress={() => setSelection(pin)}>
              <MapSymbol kind="pin" />
            </Marker>
          ))}
        </Map>
        {selection ? <MapFeatureDetails key={selection.id} title={selection.label}
          subtitle={selection.isDemo ? 'Demo waypoint' : undefined}
          fields={fields} initiallyExpanded={fields.length > 0} onClose={() => setSelection(null)} /> : null}
      </View>
      {status === 'loading' ? <View style={styles.row}>
        <ActivityIndicator color={colors.ring} />
        <Text style={styles.sub}>Loading map…</Text>
      </View> : null}
      {status === 'error' ? <View style={layout.section}>
        <Text accessibilityRole="alert" style={[styles.text, { color: colors.danger }]}>The map couldn’t load.</Text>
        <Pressable accessibilityRole="button" onPress={() => { setStatus('loading'); setAttempt(current => current + 1); }} style={styles.outline}>
          <Text style={styles.outlineText}>Retry map</Text>
        </Pressable>
      </View> : null}
      <View style={[styles.row, styles.mapWrap]}>
        {hunt.start ? <View style={styles.row}><MapSymbol kind="start" /><Text style={styles.sub}>Start</Text></View> : null}
        {hunt.end ? <View style={styles.row}><MapSymbol kind="end" /><Text style={styles.sub}>End</Text></View> : null}
        {pins.length ? <View style={styles.row}><MapSymbol kind="pin" /><Text style={styles.sub}>Saved pin</Text></View> : null}
      </View>
    </View>
  );
}

const layout = StyleSheet.create({
  section: { gap: 10 },
  symbol: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  glyph: { fontSize: 15, lineHeight: 19, fontWeight: '700' },
});
