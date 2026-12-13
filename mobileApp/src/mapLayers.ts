import { GAME_LAND_POLYGON_STYLES } from './gameLands';
import { facilityMapIcons } from './config/mapIcons';

type ZoneKey = typeof GAME_LAND_POLYGON_STYLES[number]['layer'];
type FacilityKey = keyof typeof facilityMapIcons;

export const ROUTE_MAP_LAYERS = {
  trails: { label: 'Foot Trails', color: '#9333EA', dashed: true },
  'secondary-roads': { label: 'Secondary Roads', color: '#737373', dashed: false },
  'hunter-vehicle-roads': { label: 'Hunter Access — Vehicle', color: '#2563EB', dashed: false },
  'hunter-4wd-roads': { label: 'Hunter Access — 4WD', color: '#EA580C', dashed: true },
  'disabled-atv-roads': { label: 'Disabled ATV Routes', color: '#0D9488', dashed: true },
  'disabled-sportsman-roads': { label: 'Disabled Sportsman Roads', color: '#D4A000', dashed: false },
};

export type RouteLayerKey = keyof typeof ROUTE_MAP_LAYERS;
export type MapLayerKey = ZoneKey | FacilityKey | RouteLayerKey | 'state-boundaries';
export type MapLayerVisibility = Record<MapLayerKey, boolean>;

type LayerOption = { key: MapLayerKey; label: string; detail?: string } & (
  { colors: string[]; icon?: never } | { icon: number; colors?: never }
);

const zoneOptions = [
  { key: 'game-land', label: 'Game Land boundaries', detail: 'Includes overview markers' },
  { key: 'safety-zone', label: 'Safety zones' },
  { key: 'archery-zone', label: 'Archery zones' },
  { key: 'restricted-zone', label: 'Restricted zones' },
  { key: 'waterfowl-impoundment', label: 'Waterfowl impoundments' },
  { key: 'bear-management', label: 'Bear management areas' },
  { key: 'wildlife-refuge', label: 'Wildlife refuges' },
  { key: 'small-game-focal-area', label: 'Small game focal areas' },
  { key: 'special-regulations', label: 'Special regulations' },
  { key: 'field-trial-grounds', label: 'Field trial grounds' },
] as const satisfies readonly { key: ZoneKey; label: string; detail?: string }[];

const facilityOptions = [
  { key: 'parking', label: 'Parking' },
  { key: 'camping', label: 'Camping' },
  { key: 'shooting-range', label: 'Shooting ranges' },
  { key: 'waterfowl-blind', label: 'Waterfowl blinds' },
  { key: 'disabled-sportsman-blind', label: 'Disabled sportsman blinds' },
] as const satisfies readonly { key: FacilityKey; label: string }[];

export const STATE_BOUNDARY_COLOR = '#526A80';
export const MAP_LAYER_GROUPS: { title: string; options: LayerOption[] }[] = [
  { title: 'Game Lands & Zones', options: zoneOptions.map(option => ({
    ...option,
    colors: GAME_LAND_POLYGON_STYLES.filter(style => style.layer === option.key).map(style => style.color),
  })) },
  { title: 'Access & Facilities', options: facilityOptions.map(option => ({
    ...option,
    icon: facilityMapIcons[option.key],
  })) },
  { title: 'Roads & Trails', options: (Object.keys(ROUTE_MAP_LAYERS) as RouteLayerKey[]).map(key => ({
    key,
    label: ROUTE_MAP_LAYERS[key].label,
    colors: [ROUTE_MAP_LAYERS[key].color],
  })) },
  { title: 'Geographic Overlays', options: [
    { key: 'state-boundaries', label: 'State boundaries', colors: [STATE_BOUNDARY_COLOR] },
  ] },
];

const keys = MAP_LAYER_GROUPS.flatMap(group => group.options.map(option => option.key));

export function setAllMapLayers(visible: boolean): MapLayerVisibility {
  return Object.fromEntries(keys.map(key => [key, visible])) as MapLayerVisibility;
}

export const DEFAULT_MAP_LAYER_VISIBILITY = { ...setAllMapLayers(true), 'state-boundaries': false };

export function parseMapLayerVisibility(raw: string | null): MapLayerVisibility {
  if (!raw) return DEFAULT_MAP_LAYER_VISIBILITY;
  try {
    const stored = JSON.parse(raw) as Partial<MapLayerVisibility> | null;
    const visibility = { ...DEFAULT_MAP_LAYER_VISIBILITY };
    for (const key of keys) {
      const value = stored?.[key];
      if (typeof value === 'boolean') visibility[key] = value;
    }
    return visibility;
  } catch {
    return DEFAULT_MAP_LAYER_VISIBILITY;
  }
}
