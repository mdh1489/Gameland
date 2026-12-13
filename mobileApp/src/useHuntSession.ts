import { useEffect, useRef, useState } from 'react';
import {
  EMPTY_ACTIVE_HUNT, endActiveHunt, readActiveHunt, saveActiveHunt, startActiveHunt,
} from './activeHunt';
import type { ActiveHuntState, HuntLocation } from './activeHunt';
import { api } from './api';
import { findActiveHunt } from './huntHistory';
import type { User } from './types';

export type HuntControls = {
  active: boolean;
  busy: boolean;
  toggle: (getStartLocation: () => Promise<HuntLocation>, endLocation?: HuntLocation) => void;
};

export function useHuntSession(
  userId: string | undefined,
  offline: boolean,
  saveProfile: (user: User) => Promise<void>,
  onError: (message: string) => void,
) {
  const [session, setSession] = useState<{ userId: string; state: ActiveHuntState } | null>(null);
  const [acting, setActing] = useState(false);
  const pendingAction = useRef<Promise<void> | null>(null);
  const suspended = useRef(false);
  const current = session?.userId === userId ? session : null;

  useEffect(() => {
    if (!userId) {
      setSession(null);
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    let cancelled = false;

    async function restore(owner: string) {
      let state = await readActiveHunt(owner).catch(() => EMPTY_ACTIVE_HUNT);
      if (cancelled) return;

      if (!offline) {
        const timeout = setTimeout(() => controller.abort(), 12000);
        try {
          const id = await findActiveHunt(signal);
          if (!signal.aborted) {
            state = { id, pendingId: id ? null : state.pendingId };
            await saveActiveHunt(owner, state).catch(() => {});
          }
        } catch {
          // Keep the saved session when the server is temporarily unavailable.
        } finally {
          clearTimeout(timeout);
        }
      }
      if (!cancelled) setSession({ userId: owner, state });
    }

    void restore(userId);
    return () => { cancelled = true; controller.abort(); };
  }, [userId, offline]);

  function toggle(getStartLocation: () => Promise<HuntLocation>, endLocation?: HuntLocation) {
    if (suspended.current || pendingAction.current || !current || offline) return;

    const { userId: owner, state } = current;
    setActing(true);
    pendingAction.current = (async () => {
      const ending = state.id !== null;
      let nextId: string | null = null;

      try {
        if (state.id) {
          await endActiveHunt(state.id, endLocation);
        } else {
          const result = await startActiveHunt(state, getStartLocation, async pendingId => {
            const next = { id: null, pendingId };
            await saveActiveHunt(owner, next);
            setSession({ userId: owner, state: next });
          });
          nextId = result.id;
          if (!result.started) {
            const next = { id: nextId, pendingId: null };
            setSession({ userId: owner, state: next });
            await saveActiveHunt(owner, next);
            return;
          }
        }
      } catch (error) {
        onError(error instanceof Error ? error.message : String(error));
        return;
      }

      const next = { id: nextId, pendingId: null };
      setSession({ userId: owner, state: next });
      const saved = await saveActiveHunt(owner, next).then(() => true, () => false);

      try {
        await saveProfile(await api.settings({ sharing_enabled: !ending }));
      } catch {
        onError(ending
          ? 'Hunt ended, but location sharing couldn’t turn off. You can turn it off in Settings.'
          : 'Hunt started, but location sharing couldn’t turn on. You can turn it on in Settings.');
        return;
      }

      if (!saved) onError('The hunt was updated on the server, but the device couldn’t save its session.');
    })().finally(() => {
      pendingAction.current = null;
      setActing(false);
    });
  }

  const controls: HuntControls = { active: !!current?.state.id, busy: acting || !current, toggle };
  return {
    controls,
    pauseForLogout: () => {
      if (suspended.current) return null;
      suspended.current = true;
      return pendingAction.current ?? Promise.resolve();
    },
    resume: () => { suspended.current = false; },
  };
}
