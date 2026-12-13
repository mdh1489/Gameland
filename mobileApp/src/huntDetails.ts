import { api } from './api';
import { huntCountValue, huntDateValue } from './huntHistory';
import { isValidMapCoordinate } from './proximityCircle';

export type HuntCoordinate = [longitude: number, latitude: number];

export type HuntWaypoint = {
  id: string;
  coordinate: HuntCoordinate | null;
  label: string;
  kind: string | null;
  notes: string | null;
  isDemo: boolean;
};

export type HuntDetails = {
  title: string;
  startedAt: number | null;
  endedAt: number | null;
  durationSeconds: number | null;
  notes: string | null;
  isDemo: boolean;
  start: HuntCoordinate | null;
  end: HuntCoordinate | null;
  route: HuntCoordinate[] | null;
  routeUnavailable: boolean;
  waypoints: HuntWaypoint[] | null;
  pointCount: number | null;
};

function object(value: unknown) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() || null : null;
}

function coordinate(longitude: unknown, latitude: unknown): HuntCoordinate | null {
  return typeof longitude === 'number' && typeof latitude === 'number' && isValidMapCoordinate(latitude, longitude)
    ? [longitude, latitude]
    : null;
}

function readWaypoints(value: unknown): HuntWaypoint[] | null {
  if (!Array.isArray(value)) return null;
  const result: HuntWaypoint[] = [];
  for (const entry of value) {
    const item = object(entry);
    if (!item || typeof item.id !== 'string' || !item.id.trim()) return null;
    result.push({
      id: item.id,
      coordinate: coordinate(item.longitude, item.latitude),
      label: text(item.label) ?? 'Untitled waypoint',
      kind: text(item.kind),
      notes: text(item.notes),
      isDemo: item.is_demo === true,
    });
  }
  return result;
}

function readRoute(value: unknown) {
  const feature = object(value);
  if (feature?.type !== 'Feature') throw new Error('Invalid hunt route response');
  const count = huntCountValue(object(feature.properties)?.point_count);
  if (feature.geometry === null) return { route: null, count };

  const geometry = object(feature.geometry);
  if (geometry?.type !== 'LineString' || !Array.isArray(geometry.coordinates)) {
    throw new Error('Invalid hunt route geometry');
  }
  const route: HuntCoordinate[] = [];
  for (const position of geometry.coordinates) {
    const point = Array.isArray(position) ? coordinate(position[0], position[1]) : null;
    if (!point) throw new Error('Invalid hunt route coordinate');
    route.push(point);
  }
  if (route.length < 2) throw new Error('Incomplete hunt route geometry');
  return { route, count };
}

export async function loadHuntDetails(id: string, signal: AbortSignal): Promise<HuntDetails> {
  const routeRequest = api.huntRoute(id, signal).then(readRoute).catch(() => null);
  const response = object(await api.hunt(id, signal));
  const hunt = object(response?.hunt);
  if (!hunt || hunt.id !== id) throw new Error('Invalid hunt details response');

  const includedWaypoints = readWaypoints(response?.waypoints);
  const waypointRequest = includedWaypoints !== null ? Promise.resolve(includedWaypoints) : api.huntWaypoints(id, signal)
    .then(value => readWaypoints(object(value)?.waypoints))
    .catch(() => null);
  const [route, waypoints] = await Promise.all([routeRequest, waypointRequest]);
  const startedAt = huntDateValue(hunt.started_at);
  const endedAt = huntDateValue(hunt.ended_at);
  const durationSeconds = startedAt !== null && endedAt !== null && endedAt >= startedAt
    ? Math.floor((endedAt - startedAt) / 1000)
    : null;

  return {
    title: text(hunt.title) ?? 'Untitled hunt',
    startedAt,
    endedAt,
    durationSeconds,
    notes: text(hunt.notes),
    isDemo: hunt.is_demo === true,
    start: coordinate(hunt.start_longitude, hunt.start_latitude),
    end: coordinate(hunt.end_longitude, hunt.end_latitude),
    route: route?.route ?? null,
    routeUnavailable: route === null,
    waypoints,
    pointCount: huntCountValue(response?.point_count) ?? route?.count ?? null,
  };
}

export function waypointType(kind: string) {
  const label = kind.replace(/[_-]+/g, ' ');
  return label.charAt(0).toUpperCase() + label.slice(1);
}
