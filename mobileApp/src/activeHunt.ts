import { api, ApiError } from './api';
import { getSetting, setting } from './db';
import { findActiveHunt, huntDateValue } from './huntHistory';
import { isValidMapCoordinate } from './proximityCircle';

export type HuntLocation = { latitude: number; longitude: number };

export type ActiveHuntState = { id: string | null; pendingId: string | null };
export const EMPTY_ACTIVE_HUNT: ActiveHuntState = { id: null, pendingId: null };
const storageKey = 'active-hunt';

function object(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function idValue(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

export async function readActiveHunt(userId: string): Promise<ActiveHuntState> {
  const raw = await getSetting(userId, storageKey);
  if (!raw) return EMPTY_ACTIVE_HUNT;

  try {
    const saved = object(JSON.parse(raw));
    return { id: idValue(saved?.id), pendingId: idValue(saved?.pendingId) };
  } catch {
    return EMPTY_ACTIVE_HUNT;
  }
}

export function saveActiveHunt(userId: string, state: ActiveHuntState) {
  return setting(userId, storageKey, JSON.stringify(state));
}

function newHuntId() {
  // This client-generated UUID identifies retries of the same start request.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, part => {
    const random = Math.floor(Math.random() * 16);
    const digit = part === 'x' ? random : (random & 3) | 8;
    return digit.toString(16);
  });
}

async function getHuntRecord(id: string) {
  try {
    const response = object(await api.hunt(id));
    const hunt = object(response?.hunt);
    if (hunt?.id !== id) throw new Error('Couldn’t verify the hunt with the server.');
    return hunt;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

function hasEnded(hunt: Record<string, unknown>) {
  const status = typeof hunt.status === 'string' ? hunt.status.toLowerCase().trim() : '';
  return huntDateValue(hunt.ended_at) !== null || ['complete', 'completed', 'ended', 'finished'].includes(status);
}

export async function startActiveHunt(
  state: ActiveHuntState,
  getLocation: () => Promise<HuntLocation>,
  savePending: (pendingId: string) => Promise<void>,
): Promise<{ id: string; started: boolean }> {
  const existingId = await findActiveHunt();
  if (existingId) return { id: existingId, started: existingId === state.pendingId };

  const previous = state.pendingId ? await getHuntRecord(state.pendingId) : null;
  if (previous && !hasEnded(previous) && state.pendingId) {
    return { id: state.pendingId, started: true };
  }

  const location = await getLocation();
  if (!isValidMapCoordinate(location.latitude, location.longitude)) throw new Error('Couldn’t get a valid location to start the hunt.');
  // A permission prompt can take time. Check again before creating the hunt.
  const concurrentId = await findActiveHunt();
  if (concurrentId) return { id: concurrentId, started: concurrentId === state.pendingId };

  const id = !previous && state.pendingId ? state.pendingId : newHuntId();
  await savePending(id);

  try {
    const response = object(await api.startHunt({
      id,
      started_at: new Date().toISOString(),
      start_latitude: location.latitude,
      start_longitude: location.longitude,
    }));
    const hunt = object(response?.hunt);
    const returnedId = idValue(hunt?.id ?? response?.id ?? response?.hunt_id);
    if (returnedId) return { id: returnedId, started: true };
    throw new Error('Couldn’t confirm that your hunt started. Try Start Hunt again to check.');
  } catch (error) {
    // The server may have accepted the request before the connection was lost.
    const created = await getHuntRecord(id).catch(() => null);
    if (created && !hasEnded(created)) return { id, started: true };
    const activeId = await findActiveHunt().catch(() => null);
    if (activeId) return { id: activeId, started: activeId === id };
    throw error;
  }
}

export async function endActiveHunt(id: string, location?: HuntLocation) {
  const endLocation = location && isValidMapCoordinate(location.latitude, location.longitude)
    ? { end_latitude: location.latitude, end_longitude: location.longitude }
    : undefined;

  try {
    await api.endHunt(id, { ended_at: new Date().toISOString(), ...endLocation });
  } catch (error) {
    const hunt = await getHuntRecord(id).catch(() => null);
    if (!hunt || !hasEnded(hunt)) throw error;
  }
}
