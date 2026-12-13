import React, { createContext, useContext, useMemo, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { vars } from 'nativewind';
import { useColorScheme } from '@/lib/useColorScheme';
import { readMapAppearance, readTheme, saveMapAppearance, saveTheme } from './themeStorage';
import { DEFAULT_MAP_APPEARANCE, parseMapAppearance } from '../mapAppearance';
import type { MapAppearance } from '../mapAppearance';
import type { ThemeName, Theme } from './Theme';
import lightTheme from './themes/light';
import darkTheme from './themes/dark';

const ThemeContext = createContext<Theme | null>(null);

const AppearanceContext = createContext<{ setTheme: (name: ThemeName) => Promise<void>; ready: boolean; saving: boolean; error: string }>({ setTheme: async () => {}, ready: false, saving: false, error: '' });
export const useAppearance = () => useContext(AppearanceContext);

const MapAppearanceContext = createContext<{
  mapAppearance: MapAppearance;
  updateMapAppearance: (changes: Partial<MapAppearance>) => Promise<void>;
  disabled: boolean;
  error: string;
}>({ mapAppearance: DEFAULT_MAP_APPEARANCE, updateMapAppearance: async () => {}, disabled: true, error: '' });
export const useMapAppearance = () => useContext(MapAppearanceContext);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreference] = useState<ThemeName | null>(null);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [mapAppearance, setMapAppearance] = useState(DEFAULT_MAP_APPEARANCE);
  const [mapAppearanceReady, setMapAppearanceReady] = useState(false);
  const [mapAppearanceSaving, setMapAppearanceSaving] = useState(false);
  const [mapAppearanceError, setMapAppearanceError] = useState('');
  const mapSavePending = useRef(false);
  const { colorScheme } = useColorScheme(preference);
  useEffect(() => {
    let active = true;
    readTheme().then(value => {
      if (active && (value === 'light' || value === 'dark')) setPreference(value);
    }).catch(() => { if (active) setError('Could not read your saved appearance.'); })
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    readMapAppearance().then(value => {
      if (active) setMapAppearance(parseMapAppearance(value));
    }).catch(() => {
      if (active) setMapAppearanceError('Could not read your map preferences.');
    }).finally(() => {
      if (active) setMapAppearanceReady(true);
    });
    return () => { active = false; };
  }, []);
  async function updateMapAppearance(changes: Partial<MapAppearance>) {
    if (!mapAppearanceReady || mapSavePending.current) return;
    const next = { ...mapAppearance, ...changes };
    mapSavePending.current = true;
    setMapAppearanceSaving(true);
    setMapAppearanceError('');
    setMapAppearance(next);
    try {
      await saveMapAppearance(JSON.stringify(next));
    } catch {
      setMapAppearance(mapAppearance);
      setMapAppearanceError('Could not save your map preferences. Try again.');
    } finally {
      mapSavePending.current = false;
      setMapAppearanceSaving(false);
    }
  }
  async function setTheme(name: ThemeName) {
    setSaving(true);
    setError('');
    try { await saveTheme(name); setPreference(name); }
    catch { setError('Could not save your appearance. Please try again.'); }
    finally { setSaving(false); }
  }
  const theme = colorScheme === 'dark' ? darkTheme : lightTheme;
  const variables = useMemo(() => {
    const tokens: Record<string, string> = {};
    for (const [key, value] of Object.entries(theme.colors)) tokens[`--${key}`] = value;
    for (const [key, style] of Object.entries(theme.typography)) {
      for (const [property, value] of Object.entries(style)) {
        tokens[`--${key}-${property}`] = value;
      }
    }
    return vars(tokens);
  }, [theme]);
  return (
    <AppearanceContext.Provider value={{ setTheme, ready, saving, error }}>
    <ThemeContext.Provider value={theme}>
      <View style={[{ flex: 1, backgroundColor: theme.colors.background }, variables]}>
        <MapAppearanceContext.Provider value={{
          mapAppearance, updateMapAppearance, disabled: !mapAppearanceReady || mapAppearanceSaving, error: mapAppearanceError,
        }}>
          {ready ? children : null}
        </MapAppearanceContext.Provider>
      </View>
    </ThemeContext.Provider>
    </AppearanceContext.Provider>
  );
}

export function useTheme() {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme must be used inside ThemeProvider');
  return theme;
}
