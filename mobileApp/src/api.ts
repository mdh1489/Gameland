/* global __DEV__ */
import { token } from './session';
export { token, saveToken, forgetToken } from './session';
import type { AlertRecord, Chat, ChatMessage, NearbyUser, User } from './types';

// EXPO_PUBLIC_* values are public client configuration, never credentials.
// There is intentionally no silent localhost fallback in an installable APK.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');

function configuredApi(): string {
  if (!API_URL) throw new Error('The app’s server address has not been configured.');
  if (!API_URL.startsWith('https://') && !__DEV__) throw new Error('Release builds require an HTTPS API URL.');
  return API_URL;
}
export class ApiError extends Error {
  constructor(public status:number, message:string){super(message);this.name='ApiError';}
}

export type StartHuntRequest = {
  id: string;
  started_at: string;
  start_latitude: number;
  start_longitude: number;
};

export type EndHuntRequest = {
  ended_at: string;
  end_latitude?: number;
  end_longitude?: number;
};

async function call<T>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
  const jwt = await token();
  const url = `${configuredApi()}${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('Unable to reach the server. Please try again shortly. If this continues, the app’s server connection needs to be checked.');
    }
    throw error;
  }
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
  hunts: ({ limit, offset, signal }: { limit: number; offset: number; signal?: AbortSignal }) =>
    call<{ hunts: unknown }>(`/hunts?limit=${limit}&offset=${offset}`, 'GET', undefined, signal),
  hunt: (id: string, signal?: AbortSignal) => call<unknown>(`/hunts/${encodeURIComponent(id)}`, 'GET', undefined, signal),
  startHunt: (body: StartHuntRequest) => call<unknown>('/hunts', 'POST', body),
  endHunt: (id: string, body: EndHuntRequest) => call<unknown>(`/hunts/${encodeURIComponent(id)}/end`, 'PATCH', body),
  huntRoute: (id: string, signal: AbortSignal) => call<unknown>(`/hunts/${encodeURIComponent(id)}/route`, 'GET', undefined, signal),
  huntWaypoints: (id: string, signal: AbortSignal) => call<unknown>(`/hunts/${encodeURIComponent(id)}/waypoints`, 'GET', undefined, signal),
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
