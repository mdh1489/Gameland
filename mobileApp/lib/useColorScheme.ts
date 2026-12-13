import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { useColorScheme as useNativeWindColorScheme } from 'nativewind';

// Read matchMedia after initialization so Builder's override is available.
function subscribe(onChange: () => void) {
  if (Platform.OS !== 'web') return () => {};
  const query = globalThis.window.matchMedia('(prefers-color-scheme: dark)');
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function getSnapshot(): 'light' | 'dark' {
  if (Platform.OS !== 'web') return 'light';
  return globalThis.window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function useColorScheme(override?: 'light' | 'dark' | null) {
  const webScheme = useSyncExternalStore<'light' | 'dark'>(subscribe, getSnapshot, () => 'light');
  const nativeWind = useNativeWindColorScheme();
  const { setColorScheme } = nativeWind;
  useEffect(() => {
    if (override) setColorScheme(override);
    else if (Platform.OS === 'web') setColorScheme(webScheme);
  }, [webScheme, setColorScheme, override]);
  return { colorScheme: override ?? (Platform.OS === 'web' ? webScheme : nativeWind.colorScheme) };
}
