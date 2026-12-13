import { api } from './api';

export type HuntHistoryRecord = {
  id: string;
  title: string;
  startedAt: number | null;
  status: string;
  active: boolean;
  completed: boolean;
  durationSeconds: number | null;
  gpsPointCount: number | null;
  waypointCount: number | null;
};

export function huntDateValue(value: unknown): number | null {
  const time = typeof value === 'string' ? Date.parse(value) : NaN;
  return Number.isFinite(time) ? time : null;
}

export function huntCountValue(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export function formatHuntDuration(seconds: number | null) {
  if (seconds === null) return 'Unavailable';
  if (seconds < 60) return `${seconds}s`;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
}

function readHunt(value: unknown): HuntHistoryRecord {
  if (!value || typeof value !== 'object') throw new Error('Invalid hunt record');
  const record = value as Record<string, unknown>;
  const id = record.id ?? record.hunt_id;
  if (typeof id !== 'string' || !id.trim()) throw new Error('Invalid hunt ID');

  const startedAt = huntDateValue(record.started_at ?? record.created_at);
  const endedAt = huntDateValue(record.ended_at);
  const rawStatus = typeof record.status === 'string' ? record.status.trim().toLowerCase() : '';
  const completed = ['complete', 'completed', 'ended', 'finished'].includes(rawStatus) || (!rawStatus && endedAt !== null);
  const activeStatus = ['active', 'in_progress', 'in progress', 'started'].includes(rawStatus);
  const active = endedAt === null && activeStatus;
  const inProgress = activeStatus || !rawStatus;
  const status = completed ? 'Completed' : inProgress ? 'In progress' : rawStatus.replace(/[_-]/g, ' ');
  const elapsedSeconds = startedAt !== null && endedAt !== null && endedAt >= startedAt
    ? Math.floor((endedAt - startedAt) / 1000)
    : null;

  return {
    id,
    title: typeof record.title === 'string' ? record.title.trim() || 'Untitled hunt' : 'Untitled hunt',
    startedAt,
    status: status.charAt(0).toUpperCase() + status.slice(1),
    active,
    completed,
    durationSeconds: completed ? huntCountValue(record.duration_seconds) ?? elapsedSeconds : null,
    gpsPointCount: huntCountValue(record.gps_point_count ?? record.gps_points_count ?? record.point_count ?? record.track_point_count ?? record.points_count),
    waypointCount: huntCountValue(record.waypoint_count ?? record.saved_waypoint_count ?? record.waypoints_count),
  };
}

async function* huntPages(signal?: AbortSignal) {
  const limit = 100;
  const ids = new Set<string>();

  for (let offset = 0; ; offset += limit) {
    const response = await api.hunts({ limit, offset, signal });
    if (!Array.isArray(response?.hunts)) throw new Error('Invalid hunt history response');

    const page: HuntHistoryRecord[] = [];
    for (const item of response.hunts) {
      const hunt = readHunt(item);
      if (!ids.has(hunt.id)) {
        ids.add(hunt.id);
        page.push(hunt);
      }
    }
    yield page;
    if (response.hunts.length < limit) break;
    if (page.length === 0) throw new Error('The server repeated a page of hunt history');
  }
}

export async function findActiveHunt(signal?: AbortSignal) {
  for await (const page of huntPages(signal)) {
    const active = page.find(hunt => hunt.active);
    if (active) return active.id;
  }
  return null;
}

export async function loadHuntHistory(signal: AbortSignal): Promise<HuntHistoryRecord[]> {
  const hunts: HuntHistoryRecord[] = [];
  for await (const page of huntPages(signal)) hunts.push(...page);
  return hunts.sort((first, second) => (
    (second.startedAt ?? Number.MIN_SAFE_INTEGER) - (first.startedAt ?? Number.MIN_SAFE_INTEGER)
  ));
}
