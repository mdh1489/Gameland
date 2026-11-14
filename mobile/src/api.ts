import * as SecureStore from 'expo-secure-store';
import type { AlertRecord, Chat, ChatMessage, NearbyUser, User } from './types';

// EXPO_PUBLIC_* values are public client configuration, never credentials.
// There is intentionally no silent localhost fallback in an installable APK.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');

function configuredApi(): string {
  if (!API_URL) throw new Error('API URL not configured. Set EXPO_PUBLIC_API_URL to the public HTTPS address of your Render web service and rebuild.');
  if (!API_URL.startsWith('https://') && !__DEV__) throw new Error('Release builds require an HTTPS API URL.');
  return API_URL;
}
export class ApiError extends Error {
  constructor(public status:number, message:string){super(message);this.name='ApiError';}
}
const TOKEN_KEY = 'nearby.access-token';

export async function token() { return SecureStore.getItemAsync(TOKEN_KEY); }
export async function saveToken(value: string) { await SecureStore.setItemAsync(TOKEN_KEY, value); }
export async function forgetToken() { await SecureStore.deleteItemAsync(TOKEN_KEY); }

async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const jwt = await token();
  const response = await fetch(`${configuredApi()}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new ApiError(response.status,typeof error.detail === 'string' ? error.detail : `API error ${response.status}`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const api = {
  health: () => call<{status:string}>('/health'),
  register: (email: string, display_name: string, password: string) =>
    call<{access_token: string}>('/auth/register','POST',{email,display_name,password}),
  login: (email: string, password: string) =>
    call<{access_token: string}>('/auth/login','POST',{email,password}),
  me: () => call<User>('/me'),
  settings: (changes: Partial<Pick<User,'sharing_enabled'|'proximity_alerts_enabled'|'alert_radius_m'|'allow_chat_requests'>>) =>
    call<User>('/me/settings','PATCH',changes),
  publish: (latitude: number, longitude: number, accuracy_m: number) =>
    call<{ok:boolean}>('/me/location','PUT',{latitude,longitude,accuracy_m}),
  removeLocation: () => call<void>('/me/location','DELETE'),
  nearby: (radius_m = 2000) => call<{users:NearbyUser[]; note?:string}>(`/users/nearby?radius_m=${radius_m}`),
  alerts: () => call<AlertRecord[]>('/alerts'),
  chats: () => call<Chat[]>('/chats'),
  requestChat: (other_user_id:string) => call<{id:string;status:string}>('/chats/request','POST',{other_user_id}),
  decideChat: (id:string,action:'accept'|'decline') => call<{status:string}>(`/chats/${id}/decision`,'POST',{action}),
  messages: (id:string) => call<ChatMessage[]>(`/chats/${id}/messages`),
  sendMessage: (id:string,body:string) => call<ChatMessage>(`/chats/${id}/messages`,'POST',{body}),
  block: (id:string) => call<void>(`/users/${id}/block`,'POST'),
  report: (id:string,reason:string) => call<{submitted:boolean}>(`/users/${id}/report`,'POST',{reason}),
  registerPushToken: (pushToken:string) => call<void>('/devices/push-token','POST',{token:pushToken}),
  unregisterPushToken: (pushToken:string) => call<void>('/devices/push-token','DELETE',{token:pushToken}),
};
