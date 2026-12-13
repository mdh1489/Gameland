import { useCallback, useEffect, useRef, useState } from 'react';
import { getSetting, setting } from './db';
import { DEFAULT_MAP_LAYER_VISIBILITY, parseMapLayerVisibility } from './mapLayers';
import type { MapLayerVisibility } from './mapLayers';

const storageKey = 'map-layer-visibility';
let pendingSave = Promise.resolve();

export function useMapLayerVisibility() {
  const [visibility, setVisibility] = useState(DEFAULT_MAP_LAYER_VISIBILITY);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const latest = useRef(DEFAULT_MAP_LAYER_VISIBILITY);
  const active = useRef(false);

  useEffect(() => {
    let mounted = true;
    active.current = true;
    // Finish edits from the previous Map screen before restoring on remount.
    pendingSave.then(() => getSetting('device', storageKey)).then(raw => {
      if (!mounted) return;
      latest.current = parseMapLayerVisibility(raw);
      setVisibility(latest.current);
    }).catch(() => {
      if (mounted) setError('Couldn’t read your saved map settings.');
    }).finally(() => {
      if (mounted) setReady(true);
    });
    return () => { mounted = false; active.current = false; };
  }, []);

  const updateVisibility = useCallback((changes: Partial<MapLayerVisibility>) => {
    const next = { ...latest.current, ...changes };
    latest.current = next;
    setVisibility(next);
    setError('');

    const save = pendingSave.then(() => setting('device', storageKey, JSON.stringify(next)));
    pendingSave = save.catch(() => {
      if (active.current && latest.current === next) setError('Couldn’t save your map settings. Try changing a layer again.');
    });
  }, []);

  return { visibility, updateVisibility, ready, error };
}
