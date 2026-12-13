import React from 'react';
import { GeoJSONSource, Layer } from '@maplibre/maplibre-react-native';
import disabledAtvRoads from '@/src/data/gameland-disabledATVrd.json';
import disabledSportsmanRoads from '@/src/data/gameland-disabledsportsmanrd.json';
import hunterFourWheelDriveRoads from '@/src/data/gameland-hunteraccess4wd.json';
import hunterVehicleRoads from '@/src/data/gameland-hunteraccessvehicle.json';
import secondaryRoads from '@/src/data/gameland-secondaryrd.json';
import trails from '@/src/data/gameland-trails.json';
import { ROUTE_MAP_LAYERS } from '@/src/mapLayers';
import type { MapLayerVisibility, RouteLayerKey } from '@/src/mapLayers';

const routeMinZoom = 11;
const routeLineWidth = 2.5;
const routeDashPattern = [2, 2];
const routeHitbox = { top: 8, right: 8, bottom: 8, left: 8 };

const routeSources = [
  ['secondary-roads', secondaryRoads],
  ['trails', trails],
  ['hunter-vehicle-roads', hunterVehicleRoads],
  ['hunter-4wd-roads', hunterFourWheelDriveRoads],
  ['disabled-atv-roads', disabledAtvRoads],
  ['disabled-sportsman-roads', disabledSportsmanRoads],
] as const;

const routeLayers = routeSources.map(([key, collection]) => ({
  id: `nc-game-land-${key}`,
  key,
  features: collection.features,
  data: JSON.stringify({
    type: 'FeatureCollection',
    // Keep the HTML descriptions out of the native source and look them up on tap.
    features: collection.features.flatMap(({ geometry }, routeIndex) => (
      geometry?.type === 'LineString' || geometry?.type === 'MultiLineString'
        ? [{ type: 'Feature', geometry, properties: { routeIndex } }]
        : []
    )),
  }),
}));

function routeAttributes(properties: { id: string; Name: string; description: string }) {
  const fields: Record<string, string> = { 'Game Land': properties.Name };
  const labels: Record<string, string> = { FNAME: 'Route name', GML_RD_TYP: 'Route type', trail_type: 'Route type' };
  // The bundled GIS export stores route attributes in two-column HTML table rows.
  for (const [, key, rawValue] of properties.description.matchAll(/<td>\s*([^<>]*?)\s*<\/td>\s*<td>\s*([^<>]*?)\s*<\/td>/gi)) {
    const value = rawValue.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();
    if (value && value.toLowerCase() !== '<null>') fields[labels[key] ?? key] = value;
  }
  fields['Feature ID'] = properties.id;
  return fields;
}

export const MapGameLandRouteLayers = React.memo(function MapGameLandRouteLayers({ visibility, onSelect }: {
  visibility: MapLayerVisibility;
  onSelect: (layer: RouteLayerKey, title: string, properties: Record<string, unknown>) => void;
}) {
  return <>
    {routeLayers.map(({ id, key, features, data }) => {
      const { label, color, dashed } = ROUTE_MAP_LAYERS[key];
      return <GeoJSONSource key={id} id={id} data={data} hitbox={routeHitbox} onPress={event => {
        if (!visibility[key]) return;
        const index = event.nativeEvent.features[0]?.properties?.routeIndex;
        const properties = typeof index === 'number' ? features[index]?.properties : undefined;
        if (!properties) return;
        event.stopPropagation();
        const fields = routeAttributes(properties);
        onSelect(key, fields['Route name'] || properties.Name.trim() || label, fields);
      }}>
        <Layer id={`${id}-line`} type="line" minzoom={routeMinZoom}
          layout={{ 'line-join': 'round', visibility: visibility[key] ? 'visible' : 'none' }}
          paint={{
            'line-color': color,
            'line-width': routeLineWidth,
            ...(dashed ? { 'line-dasharray': routeDashPattern } : {}),
          }} />
      </GeoJSONSource>;
    })}
  </>;
});
