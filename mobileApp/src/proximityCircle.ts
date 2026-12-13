import type { GeoJSONSourceProps } from '@maplibre/maplibre-react-native';

type FeatureCollection = Extract<GeoJSONSourceProps['data'], { type: 'FeatureCollection' }>;

export const METERS_PER_FOOT = 0.3048;
export const EMPTY_PROXIMITY_CIRCLE: FeatureCollection = { type: 'FeatureCollection', features: [] };

const EARTH_RADIUS_METERS = 6371008.8;
const RADIANS_PER_DEGREE = Math.PI / 180;
const bearings = Array.from({ length: 96 }, (_, index) => {
  // Walking west from north winds the GeoJSON exterior counterclockwise.
  const bearing = -2 * Math.PI * index / 96;
  return { sin: Math.sin(bearing), cos: Math.cos(bearing) };
});

export function isValidMapCoordinate(latitude: number, longitude: number): boolean {
  return Number.isFinite(latitude) && Math.abs(latitude) <= 90
    && Number.isFinite(longitude) && Math.abs(longitude) <= 180;
}

export function createProximityCircle(latitude: number, longitude: number, radiusMeters: number): FeatureCollection {
  if (!isValidMapCoordinate(latitude, longitude) || !Number.isFinite(radiusMeters) || radiusMeters <= 0) {
    return EMPTY_PROXIMITY_CIRCLE;
  }

  const center = latitude * RADIANS_PER_DEGREE;
  const distance = radiusMeters / EARTH_RADIUS_METERS;
  const sinCenter = Math.sin(center);
  const cosCenter = Math.cos(center);
  const sinDistance = Math.sin(distance);
  const cosDistance = Math.cos(distance);
  const ring = bearings.map(({ sin, cos }) => {
    const sinLatitude = sinCenter * cosDistance + cosCenter * sinDistance * cos;
    const pointLatitude = Math.asin(Math.max(-1, Math.min(1, sinLatitude)));
    const offset = Math.atan2(sin * sinDistance * cosCenter, cosDistance - sinCenter * sinLatitude);
    // Keep the ring continuous at the antimeridian so MapLibre can wrap it with the map.
    return [longitude + offset / RADIANS_PER_DEGREE, pointLatitude / RADIANS_PER_DEGREE];
  });
  ring.push(ring[0]);
  return {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } }],
  };
}
