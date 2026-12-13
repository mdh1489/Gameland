import type { GeoJSONSourceProps } from '@maplibre/maplibre-react-native';

type Collection = Extract<GeoJSONSourceProps['data'], { type: 'FeatureCollection' }>;
const emptySource = '{"type":"FeatureCollection","features":[]}';
let serialized: string | undefined;

export function stateBoundarySource(enabled: boolean) {
  if (enabled && !serialized) {
    const boundaries = require('./data/us-state-boundaries.json') as Record<string, number[][][][]>;
    const collection: Collection = {
      type: 'FeatureCollection',
      features: Object.entries(boundaries).map(([state, coordinates]) => ({
        type: 'Feature',
        properties: { state },
        geometry: { type: 'MultiPolygon', coordinates },
      })),
    };
    serialized = JSON.stringify(collection);
  }
  return serialized ?? emptySource;
}
