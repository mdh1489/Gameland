import { getSetting, setting } from '../db';
import type { ThemeName } from './Theme';
export const readTheme = () => getSetting('device', 'appearance');
export const saveTheme = (name: ThemeName) => setting('device', 'appearance', name);
export const readMapAppearance = () => getSetting('device', 'map-appearance');
export const saveMapAppearance = (value: string) => setting('device', 'map-appearance', value);
