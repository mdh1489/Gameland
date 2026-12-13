import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'nearby.access-token';
export async function token() { return SecureStore.getItemAsync(TOKEN_KEY); }
export async function saveToken(value: string) { await SecureStore.setItemAsync(TOKEN_KEY, value); }
export async function forgetToken() { await SecureStore.deleteItemAsync(TOKEN_KEY); }
