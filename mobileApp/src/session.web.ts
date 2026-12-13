// Browser sessions end when the tab closes; native tokens stay in SecureStore.
const TOKEN_KEY = 'nearby.access-token';
export async function token() { return globalThis.window.sessionStorage.getItem(TOKEN_KEY); }
export async function saveToken(value: string) { globalThis.window.sessionStorage.setItem(TOKEN_KEY, value); }
export async function forgetToken() { globalThis.window.sessionStorage.removeItem(TOKEN_KEY); }
