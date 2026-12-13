import type { GeoJSONSourceProps } from '@maplibre/maplibre-react-native';
import coastal from './data/gameland-coastal.json';
import markers from './data/gameland-markers.json';
import mountain from './data/gameland-mountain.json';
import nationalForest from './data/gameland-national-forest.json';
import piedmont from './data/gameland-piedmont.json';

export const GAME_LAND_BOUNDARY_ZOOM = 10;
export const GAME_LAND_BOUNDARY_COLOR = '#22C55E';

export const GAME_LAND_POLYGON_STYLES = [
  { type: 'Game Land', suffix: '', color: GAME_LAND_BOUNDARY_COLOR, layer: 'game-land' },
  { type: 'Bear Management Area', suffix: '-bear-management', color: '#8B5A3C', layer: 'bear-management' },
  { type: 'Wildlife Refuge', suffix: '-wildlife-refuge', color: '#00796B', layer: 'wildlife-refuge' },
  { type: 'Waterfowl Impoundment', suffix: '-waterfowl-impoundment', color: '#2387C2', layer: 'waterfowl-impoundment' },
  { type: 'Small Game Focal Area', suffix: '-small-game-focal-area', color: '#7A871F', layer: 'small-game-focal-area' },
  { type: 'Field Trial Grounds', suffix: '-field-trial-grounds', color: '#A65ABD', layer: 'field-trial-grounds' },
  { type: 'Archery Zone', suffix: '-archery-zone', color: '#594AB5', layer: 'archery-zone' },
  { type: 'Special Regulations', suffix: '-special-regulations', color: '#526A80', layer: 'special-regulations' },
  { type: 'Restricted Deer Hunting Zone', suffix: '-restricted-deer-hunting', color: '#AD3673', layer: 'restricted-zone' },
  { type: 'Restricted Firearms Zone', suffix: '-restricted-firearms', color: '#CA5A1B', layer: 'restricted-zone' },
  { type: 'Safety Zone', suffix: '-safety-zone', color: '#D79800', layer: 'safety-zone' },
  { type: 'Restricted Zone', suffix: '-restricted-zone', color: '#C52D43', layer: 'restricted-zone' },
] as const;

type Collection = Extract<GeoJSONSourceProps['data'], { type: 'FeatureCollection' }>;
type Feature = Collection['features'][number];
type GameLandProperties = Record<string, unknown>;

export type GameLand = {
  name: string;
  bounds: [west: number, south: number, east: number, north: number];
  tracts: GameLandProperties[];
  boundaries: string;
};

function normalizeName(value: unknown): string {
  return typeof value === 'string' ? value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase() : '';
}

function serialize(features: Feature[]): string {
  return JSON.stringify({ type: 'FeatureCollection', features });
}

const tractsByName = new Map<string, Feature[]>();
export const gameLandSources = [
  { id: 'nc-game-lands', collection: piedmont as Collection },
  { id: 'nc-game-lands-coastal', collection: coastal as Collection },
  { id: 'nc-game-lands-mountain', collection: mountain as Collection },
  { id: 'nc-game-lands-national-forest', collection: nationalForest as Collection },
].map(({ id, collection }) => {
  const boundaries = collection.features.filter(feature => feature.properties?.GML_TYPE === 'Game Land');
  for (const feature of boundaries) {
    const name = normalizeName(feature.properties?.GML_HAB);
    if (!name) continue;
    const tracts = tractsByName.get(name);
    if (tracts) tracts.push(feature);
    else tractsByName.set(name, [feature]);
  }
  const categories = new Set(collection.features.map(feature => feature.properties?.GML_TYPE));
  return {
    id,
    data: serialize(collection.features),
    polygonStyles: GAME_LAND_POLYGON_STYLES.filter(style => categories.has(style.type)),
  };
});

const seen = new Set<string>();
export const gameLandOverview = JSON.stringify({
  ...markers,
  features: markers.features.filter(feature => {
    const name = normalizeName(feature.properties?.GML_HAB);
    if (!tractsByName.has(name) || seen.has(name)) return false;
    seen.add(name);
    return true;
  }),
});

export function getGameLand(name: string): GameLand | null {
  const matches = tractsByName.get(normalizeName(name));
  if (!matches) return null;

  const bounds: GameLand['bounds'] = [Infinity, Infinity, -Infinity, -Infinity];
  const tracts: GameLandProperties[] = [];
  for (const { geometry, properties } of matches) {
    if (properties) tracts.push(properties);
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates]
      : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
    for (const polygon of polygons) {
      for (const ring of polygon) {
        for (const [longitude, latitude] of ring) {
          bounds[0] = Math.min(bounds[0], longitude);
          bounds[1] = Math.min(bounds[1], latitude);
          bounds[2] = Math.max(bounds[2], longitude);
          bounds[3] = Math.max(bounds[3], latitude);
        }
      }
    }
  }

  return bounds.every(Number.isFinite) ? { name, bounds, tracts, boundaries: serialize(matches) } : null;
}
