import type { ThemeName } from './Theme';
// Appearance survives browser sessions; authentication remains tab-scoped.
const key = 'nearby.appearance';
const mapKey = 'nearby.map-appearance';
export async function readTheme() { return globalThis.window.localStorage.getItem(key); }
export async function saveTheme(name: ThemeName) { globalThis.window.localStorage.setItem(key, name); }
export async function readMapAppearance() { return globalThis.window.localStorage.getItem(mapKey); }
export async function saveMapAppearance(value: string) { globalThis.window.localStorage.setItem(mapKey, value); }
