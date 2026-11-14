import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Camera, Map, Marker, OfflineManager } from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import type { LocationSubscription } from 'expo-location';
import { api } from './api';
import { addSearch, forgetOfflineRegion, offlineRegions, recordOfflineRegion } from './db';
import { colors, styles } from './theme';
import type { NearbyUser, User } from './types';

const STYLE_URL=process.env.EXPO_PUBLIC_MAP_STYLE_URL || 'https://demotiles.maplibre.org/style.json';
const OFFLINE_ALLOWED=process.env.EXPO_PUBLIC_ALLOW_OFFLINE_MAPS === 'true' && !STYLE_URL.includes('demotiles.maplibre.org');
type Position = {latitude:number;longitude:number;accuracy_m:number};

export function MapScreen({user,offline,onError}:{user:User;offline:boolean;onError:(text:string)=>void}) {
  const [position,setPosition]=useState<Position|null>(null);
  const [nearby,setNearby]=useState<NearbyUser[]>([]);
  const [cached,setCached]=useState(false);
  const [picked,setPicked]=useState<NearbyUser|null>(null);
  const [search,setSearch]=useState('');
  const [download,setDownload]=useState('');
  const [packs,setPacks]=useState<{pack_id:string;label:string}[]>([]);
  const [busy,setBusy]=useState(false);
  const camera=useRef<React.ElementRef<typeof Camera>>(null);
  const lastUpload=useRef(0);
  const hasCentered=useRef(false);

  const updatePosition=useCallback(async (p:Position)=>{
    setPosition(p);
    // Initial fix recenters once; don't constantly recenter while the user pans.
    if (!hasCentered.current) {
      hasCentered.current=true;
      camera.current?.easeTo({center:[p.longitude,p.latitude],zoom:14,duration:400});
    }
    if(user.sharing_enabled && !offline && p.accuracy_m<=250 && Date.now()-lastUpload.current>=15000){
      lastUpload.current=Date.now();
      try {await api.publish(p.latitude,p.longitude,p.accuracy_m);} catch(e){onError(String(e));}
    }
  },[user.sharing_enabled,offline,onError]);

  useEffect(()=>{
    let cancelled=false;
    let subscription:LocationSubscription|null=null;
    if(!user.sharing_enabled || offline) return;
    (async()=>{
      const perm=await Location.requestForegroundPermissionsAsync();
      if(perm.status!=='granted') {onError('Location permission denied. Cloud sharing cannot start.');return;}
      subscription=await Location.watchPositionAsync({accuracy:Location.Accuracy.High,timeInterval:15000,distanceInterval:10},loc=>{
        if(!cancelled) void updatePosition({latitude:loc.coords.latitude,longitude:loc.coords.longitude,accuracy_m:loc.coords.accuracy ?? 100});
      });
      if(cancelled) subscription.remove();
    })().catch(e=>onError(String(e)));
    return ()=>{cancelled=true;subscription?.remove();};
  },[user.sharing_enabled,offline,updatePosition,onError]);

  const fetchNearby=useCallback(async()=>{
    if(!user.sharing_enabled){
      setNearby([]);setCached(false);return;
    }
    if(offline){
      // Do not show another person's last known GPS coordinates after they may
      // have turned sharing off. Offline maps and OWN GPS still work.
      setNearby([]);setCached(true);return;
    }
    try{
      const res=await api.nearby(2000);
      setNearby(res.users);setCached(false);
    }catch{
      setNearby([]);setCached(true);
    }
  },[user.id,user.sharing_enabled,offline]);
  useEffect(()=>{
    void fetchNearby();
    const interval=setInterval(()=>void fetchNearby(),20000);
    return ()=>clearInterval(interval);
  },[fetchNearby]);
  useEffect(()=>{void offlineRegions(user.id).then(setPacks);},[user.id]);

  async function locateSelf(){
    try{
      setBusy(true);
      const perm=await Location.requestForegroundPermissionsAsync();
      if(perm.status!=='granted') throw new Error('GPS permission declined');
      const fix=await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.High});
      await updatePosition({latitude:fix.coords.latitude,longitude:fix.coords.longitude,accuracy_m:fix.coords.accuracy ?? 100});
    }catch(e){onError(String(e));}finally{setBusy(false);}
  }
  async function requestChat(){
    if(!picked) return;
    try{
      await api.requestChat(picked.id);
      Alert.alert('Request sent','The other user must accept before messaging.');
    }catch(e){onError(String(e));}
  }
  async function downloadRegion(){
    if(!position) return onError('Get a GPS fix before downloading a region.');
    if(!OFFLINE_ALLOWED) return onError('Configure a licensed offline tile style and EXPO_PUBLIC_ALLOW_OFFLINE_MAPS=true first.');
    setDownload('Starting map download...');
    try{
      // Approx. 5 km each direction. Longitudes account for latitude.
      const latD=0.045, lngD=0.045/Math.max(0.2,Math.cos(position.latitude*Math.PI/180));
      const bounds=[position.longitude-lngD,position.latitude-latD,position.longitude+lngD,position.latitude+latD];
      const label=`Area near ${position.latitude.toFixed(3)}, ${position.longitude.toFixed(3)}`;
      const pack=await OfflineManager.createPack({mapStyle:STYLE_URL,minZoom:9,maxZoom:15,bounds,metadata:{name:label}},
        (_pack,status)=>{setDownload(`Map download: ${status.state ?? 'active'}`);},
        (_pack,error)=>{setDownload(`Download error: ${String(error)}`);});
      await recordOfflineRegion(pack.id,user.id,label,bounds,9,15);
      setPacks(await offlineRegions(user.id));
      setDownload('Download started. Keep the app open and verify pack completion before going offline.');
    }catch(e){onError(String(e));setDownload('Download failed');}
  }
  async function deleteRegion(id:string){
    try{
      await OfflineManager.deletePack(id);
      await forgetOfflineRegion(id);
      setPacks(await offlineRegions(user.id));
    }catch(e){onError(String(e));}
  }
  async function blockSelected(){
    if(!picked)return;
    try{await api.block(picked.id);setNearby(s=>s.filter(u=>u.id!==picked.id));setPicked(null);}
    catch(e){onError(String(e));}
  }
  const shown=nearby.filter(u=>u.display_name.toLowerCase().includes(search.trim().toLowerCase()));
  return <ScrollView contentContainerStyle={styles.page}>
    <Text style={styles.heading}>Nearby map</Text>
    <Text style={styles.sub}>Opted-in users within 2 km of your current published location. Proximity alerts use a separate threshold.</Text>
    <View style={[styles.row,{justifyContent:'space-between'}]}>
      <Pressable style={styles.button} disabled={busy} onPress={()=>void locateSelf()}><Text style={styles.buttonText}>Locate me</Text></Pressable>
      <Text style={{color:cached?colors.danger:colors.green}}>{cached?'OFFLINE / CACHED':user.sharing_enabled?'LIVE MAP':'SHARING OFF'}</Text>
    </View>
    <View style={{height:410,borderRadius:12,overflow:'hidden',backgroundColor:colors.panel}}>
      <Map style={{flex:1}} mapStyle={STYLE_URL}>
        <Camera ref={camera} initialViewState={{center:[-98.5795,39.8283],zoom:11}} />
        {position && <Marker lngLat={[position.longitude,position.latitude]} id="you">
          <View style={{width:20,height:20,borderRadius:10,backgroundColor:colors.blue,borderWidth:3,borderColor:'white'}}/>
        </Marker>}
        {shown.map(u=><Marker key={u.id} id={u.id} lngLat={[u.longitude,u.latitude]} onPress={()=>setPicked(u)}>
          <View style={{width:17,height:17,borderRadius:9,backgroundColor:colors.green,borderWidth:2,borderColor:'white'}}/>
        </Marker>)}
      </Map>
    </View>
    {cached && <Text style={{color:colors.danger}}>Live nearby users are unavailable. Previously seen user coordinates are hidden while disconnected.</Text>}
    {!user.sharing_enabled && <Text style={styles.sub}>Your GPS works locally, but cloud nearby-user discovery requires opt-in location sharing.</Text>}
    <View style={styles.card}>
      <Text style={styles.label}>Filter map users</Text>
      <TextInput style={styles.input} value={search} onChangeText={setSearch} placeholderTextColor={colors.muted} placeholder="Search display name" onSubmitEditing={()=>void addSearch(user.id,search)}/>
      <Text style={styles.sub}>{shown.length} users shown</Text>
    </View>
    {picked && <View style={styles.card}>
      <Text style={styles.label}>{picked.display_name} · {Math.round(picked.distance_m*3.28084)} ft away</Text>
      <Text style={styles.sub}>Last update: {new Date(picked.updated_at).toLocaleString()}</Text>
      {cached ? <Text style={styles.sub}>Messaging unavailable from stale markers.</Text>
        : picked.distance_m <= user.alert_radius_m ? <Pressable style={styles.button} onPress={()=>void requestChat()}><Text style={styles.buttonText}>Request chat</Text></Pressable>
        : <Text style={styles.sub}>Chat requests open when the user is within your {Math.round(user.alert_radius_m*3.28084)} ft proximity threshold.</Text>}
      <Pressable style={styles.outline} onPress={()=>void blockSelected()}><Text style={styles.outlineText}>Block user</Text></Pressable>
    </View>}
    <View style={styles.card}>
      <Text style={styles.label}>Offline maps</Text>
      <Text style={styles.sub}>Tiles are stored by MapLibre, not in SQLite. You must obtain a map provider that permits offline downloads before using this feature.</Text>
      <Pressable style={styles.outline} disabled={!OFFLINE_ALLOWED} onPress={()=>void downloadRegion()}>
        <Text style={styles.outlineText}>{OFFLINE_ALLOWED?'Download ~10 km map area':'Configure licensed offline tiles first'}</Text>
      </Pressable>
      {!!download && <Text style={styles.sub}>{download}</Text>}
      {packs.map(p=><View key={p.pack_id} style={styles.row}>
        <Text style={[styles.sub,{flex:1}]}>{p.label}</Text>
        <Pressable onPress={()=>void deleteRegion(p.pack_id)}><Text style={{color:colors.danger}}>Delete</Text></Pressable>
      </View>)}
    </View>
  </ScrollView>;
}
