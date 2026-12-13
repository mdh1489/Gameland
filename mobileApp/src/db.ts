import * as SQLite from 'expo-sqlite';
import type { NearbyUser, ChatMessage } from './types';

let opening: Promise<SQLite.SQLiteDatabase> | null = null;

export async function database() {
  if (!opening) opening = (async () => {
    const db = await SQLite.openDatabaseAsync('nearby-local.db');
    await db.execAsync('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;');
    const r = await db.getFirstAsync<{user_version:number}>('PRAGMA user_version');
    const version = r?.user_version ?? 0;
    if (version > 1) throw new Error('Local DB schema is newer than app');
    if (version === 0) {
      await db.withExclusiveTransactionAsync(async tx => {
        await tx.execAsync(`
          CREATE TABLE IF NOT EXISTS app_settings (
            user_id TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL,
            changed_at TEXT NOT NULL, PRIMARY KEY(user_id,key)
          );
          CREATE TABLE IF NOT EXISTS search_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL, search_term TEXT NOT NULL,
            searched_at TEXT NOT NULL
          );
          CREATE INDEX IF NOT EXISTS ix_search_history_user ON search_history(user_id,searched_at DESC);
          CREATE TABLE IF NOT EXISTS nearby_cache (
            user_id TEXT NOT NULL, nearby_user_id TEXT NOT NULL,
            display_name TEXT NOT NULL, latitude REAL NOT NULL,
            longitude REAL NOT NULL, distance_m REAL NOT NULL,
            seen_at TEXT NOT NULL,
            PRIMARY KEY(user_id,nearby_user_id)
          );
          CREATE TABLE IF NOT EXISTS message_cache (
            user_id TEXT NOT NULL, message_id INTEGER NOT NULL,
            conversation_id TEXT NOT NULL, sender_id TEXT NOT NULL,
            body TEXT NOT NULL, created_at TEXT NOT NULL,
            PRIMARY KEY(user_id,message_id)
          );
          CREATE TABLE IF NOT EXISTS offline_regions (
            pack_id TEXT PRIMARY KEY, user_id TEXT NOT NULL,
            label TEXT NOT NULL, west REAL NOT NULL, south REAL NOT NULL,
            east REAL NOT NULL, north REAL NOT NULL,
            min_zoom REAL NOT NULL, max_zoom REAL NOT NULL,
            saved_at TEXT NOT NULL
          );
          CREATE TABLE IF NOT EXISTS sync_outbox (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL, kind TEXT NOT NULL,
            payload_json TEXT NOT NULL, created_at TEXT NOT NULL,
            retry_count INTEGER NOT NULL DEFAULT 0
          );
          PRAGMA user_version=1;
        `);
      });
    }
    return db;
  })();
  return opening;
}

export async function setting(userId:string,key:string,value:string) {
  const db=await database();
  await db.runAsync('INSERT INTO app_settings(user_id,key,value,changed_at) VALUES(?,?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET value=excluded.value,changed_at=excluded.changed_at',userId,key,value,new Date().toISOString());
}
export async function addSearch(userId:string, term:string) {
  const trimmed=term.trim(); if(!trimmed) return;
  const db=await database();
  await db.runAsync('INSERT INTO search_history(user_id,search_term,searched_at) VALUES(?,?,?)',userId,trimmed,new Date().toISOString());
}
export async function recentSearches(userId:string) {
  const db=await database();
  return db.getAllAsync<{search_term:string; searched_at:string}>('SELECT search_term,searched_at FROM search_history WHERE user_id=? ORDER BY searched_at DESC LIMIT 15',userId);
}
export async function saveNearbyCache(userId:string, users:NearbyUser[]) {
  const db=await database();
  await db.withExclusiveTransactionAsync(async tx=>{
    await tx.runAsync('DELETE FROM nearby_cache WHERE user_id=?',userId);
    for(const u of users) await tx.runAsync('INSERT INTO nearby_cache(user_id,nearby_user_id,display_name,latitude,longitude,distance_m,seen_at) VALUES(?,?,?,?,?,?,?)',userId,u.id,u.display_name,u.latitude,u.longitude,u.distance_m,u.updated_at);
  });
}
export async function readNearbyCache(userId:string):Promise<NearbyUser[]> {
  const db=await database();
  const rows=await db.getAllAsync<{nearby_user_id:string;display_name:string;latitude:number;longitude:number;distance_m:number;seen_at:string}>('SELECT * FROM nearby_cache WHERE user_id=? AND seen_at >= ?',userId,new Date(Date.now()-5*60*1000).toISOString());
  return rows.map(r=>({id:r.nearby_user_id,display_name:r.display_name,latitude:r.latitude,longitude:r.longitude,distance_m:r.distance_m,updated_at:r.seen_at}));
}
export async function saveMessageCache(userId:string,chatId:string,messages:ChatMessage[]) {
  const db=await database();
  await db.withExclusiveTransactionAsync(async tx=>{
    for(const m of messages) await tx.runAsync('INSERT OR REPLACE INTO message_cache(user_id,message_id,conversation_id,sender_id,body,created_at) VALUES(?,?,?,?,?,?)',userId,m.id,chatId,m.sender_id,m.body,m.created_at);
  });
}
export async function getMessageCache(userId:string,chatId:string):Promise<ChatMessage[]> {
  const db=await database();
  return db.getAllAsync<ChatMessage>('SELECT message_id AS id,sender_id,body,created_at FROM message_cache WHERE user_id=? AND conversation_id=? ORDER BY created_at',userId,chatId);
}
export async function recordOfflineRegion(packId:string,userId:string,label:string,bounds:number[],minZoom:number,maxZoom:number){
  const db=await database();
  await db.runAsync('INSERT OR REPLACE INTO offline_regions(pack_id,user_id,label,west,south,east,north,min_zoom,max_zoom,saved_at) VALUES(?,?,?,?,?,?,?,?,?,?)',packId,userId,label,...bounds,minZoom,maxZoom,new Date().toISOString());
}
export async function offlineRegions(userId:string){
  const db=await database();
  return db.getAllAsync<{pack_id:string;label:string;saved_at:string}>('SELECT pack_id,label,saved_at FROM offline_regions WHERE user_id=? ORDER BY saved_at DESC',userId);
}
export async function forgetOfflineRegion(id:string){
  const db=await database(); await db.runAsync('DELETE FROM offline_regions WHERE pack_id=?',id);
}
export async function clearSessionCache(userId:string){
  const db=await database();
  await db.runAsync('DELETE FROM nearby_cache WHERE user_id=?',userId);
  await db.runAsync('DELETE FROM message_cache WHERE user_id=?',userId);
}
export async function getSetting(userId:string,key:string) {
  const db=await database();
  const row=await db.getFirstAsync<{value:string}>('SELECT value FROM app_settings WHERE user_id=? AND key=?',userId,key);
  return row?.value ?? null;
}
