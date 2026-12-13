import type { ChatMessage } from './types';

// Keep preview data in this tab, separate from the native SQLite database.
const key = (userId: string, name: string) => `nearby.cache.${JSON.stringify([userId, name])}`;
export async function database() {
  // Access can throw when browser storage is blocked; App displays that error.
  return globalThis.window.sessionStorage;
}
export async function setting(userId: string, name: string, value: string) {
  (await database()).setItem(key(userId, name), value);
}
export async function getSetting(userId: string, name: string) {
  return (await database()).getItem(key(userId, name));
}
export async function saveMessageCache(userId: string, chatId: string, messages: ChatMessage[]) {
  const previous = await getMessageCache(userId, chatId);
  const merged = new Map(previous.map(message => [message.id, message]));
  messages.forEach(message => merged.set(message.id, message));
  await setting(userId, `messages:${chatId}`, JSON.stringify([...merged.values()]));
}
export async function getMessageCache(userId: string, chatId: string): Promise<ChatMessage[]> {
  const raw = await getSetting(userId, `messages:${chatId}`);
  const messages: ChatMessage[] = raw ? JSON.parse(raw) : [];
  return messages.sort((a, b) => a.created_at.localeCompare(b.created_at));
}
export async function clearSessionCache(userId: string) {
  const storage = await database();
  const prefix = `nearby.cache.${JSON.stringify([userId]).slice(0, -1)},`;
  Object.keys(storage).filter(name => name.startsWith(prefix)).forEach(name => storage.removeItem(name));
}
