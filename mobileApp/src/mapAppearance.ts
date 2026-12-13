export const MARKER_COLORS = [
  { name: 'Orange', color: '#F97316' },
  { name: 'Forest Green', color: '#16A34A' },
  { name: 'Teal', color: '#0D9488' },
  { name: 'Royal Blue', color: '#2563EB' },
  { name: 'Purple', color: '#7C3AED' },
  { name: 'Rose', color: '#E11D48' },
] as const;

export type MapAppearance = {
  markerColor: typeof MARKER_COLORS[number]['color'];
  showProximityCircle: boolean;
};

export const DEFAULT_MAP_APPEARANCE: MapAppearance = {
  markerColor: MARKER_COLORS[0].color,
  showProximityCircle: true,
};

export function parseMapAppearance(raw: string | null): MapAppearance {
  if (!raw) return DEFAULT_MAP_APPEARANCE;
  try {
    const stored = JSON.parse(raw) as Partial<MapAppearance> | null;
    return {
      markerColor: MARKER_COLORS.find(({ color }) => color === stored?.markerColor)?.color ?? DEFAULT_MAP_APPEARANCE.markerColor,
      showProximityCircle: typeof stored?.showProximityCircle === 'boolean' ? stored.showProximityCircle : true,
    };
  } catch {
    return DEFAULT_MAP_APPEARANCE;
  }
}
