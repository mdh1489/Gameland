import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Camera, GeoJSONSource, Images, Layer, Map, Marker, OfflineManager } from '@maplibre/maplibre-react-native';
import type { GeoJSONSourceProps, ImagesProps } from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import type { LocationSubscription } from 'expo-location';
import { api } from './api';
import { addSearch, forgetOfflineRegion, offlineRegions, recordOfflineRegion } from './db';
import { GAME_LAND_BOUNDARY_COLOR, GAME_LAND_BOUNDARY_ZOOM, gameLandOverview, gameLandSources, getGameLand } from './gameLands';
import type { GameLand } from './gameLands';
import { ROUTE_MAP_LAYERS, STATE_BOUNDARY_COLOR } from './mapLayers';
import type { MapLayerVisibility, RouteLayerKey } from './mapLayers';
import { createProximityCircle, EMPTY_PROXIMITY_CIRCLE, isValidMapCoordinate } from './proximityCircle';
import { stateBoundarySource } from './stateBoundaries';
import { useAppTheme } from './theme';
import { useMapAppearance } from './theming/ThemeProvider';
import { useMapLayerVisibility } from './useMapLayerVisibility';
import type { HuntControls } from './useHuntSession';
import type { NearbyUser, User } from './types';
import { MapFeatureDetails, type DetailField } from '@/components/MapFeatureDetails';
import { GameLandDetails } from '@/components/GameLandDetails';
import { LocationSharingButton } from '@/components/LocationSharingButton';
import { MapAvatar } from '@/components/MapAvatar';
import { MapFacilityLayers } from '@/components/MapFacilityLayers';
import { MapGameLandRouteLayers } from '@/components/MapGameLandRouteLayers';
import { MapSettings, MapSettingsButton } from '@/components/MapSettings';

import { markerLabelLayout, markerLabelPaint, MAP_STYLES } from './mapStyles';
type Position = {latitude:number;longitude:number;accuracy_m:number};

type Selection =
  | { kind: 'land'; land: GameLand }
  | { kind: 'gis'; category: string; title: string; fields: DetailField[]; land?: GameLand; routeLayer?: RouteLayerKey }
  | { kind: 'person'; id: string; status?: string }
  | { kind: 'self' };

function gisSelection(category: string, title: string, properties: Record<string, unknown>, land?: GameLand): Extract<Selection, { kind: 'gis' }> {
  const fields = Object.entries(properties).flatMap(([label, value]) => {
    if (label === 'facilityIcon') return [];
    if (typeof value === 'number' || typeof value === 'boolean' || (typeof value === 'string' && value.trim())) {
      return [{ label, value: String(value).trim() }];
    }
    return [];
  });
  return { kind: 'gis', category, title, fields, land };
}

const gameLandImages: ImagesProps['images'] = {
  'ncwrc-game-land': require('../assets/images/ncwrc-game-land.png') as number,
};

function polygonLayers(id: string, color: string, visible: boolean, options: {
  filter?: ['==', ['get', 'GML_TYPE'], string];
  minzoom?: number;
  maxzoom?: number;
}) {
  const fillId = `${id}-fill`;
  const lineId = `${id}-boundary`;
  const layout = { visibility: visible ? 'visible' : 'none' } as const;
  return [
    <Layer key={fillId} id={fillId} type="fill" layout={layout} {...options}
      paint={{ 'fill-color': color, 'fill-opacity': 0.12 }} />,
    <Layer key={lineId} id={lineId} type="line" layout={layout} {...options}
      paint={{ 'line-color': color, 'line-width': 2 }} />,
  ];
}

const GameLandsOverlay = React.memo(function GameLandsOverlay({ selection, visibility, useEsriFont, onPress }: {
  selection: GameLand | null;
  visibility: MapLayerVisibility;
  useEsriFont: boolean;
  onPress: NonNullable<GeoJSONSourceProps['onPress']>;
}) {
  const showGameLand = visibility['game-land'];
  const overviewVisibility = showGameLand ? 'visible' : 'none';
  return <>
    {gameLandSources.map(({ id, data, polygonStyles }) => (
      <GeoJSONSource key={id} id={id} data={data} onPress={onPress}>
        {polygonStyles.flatMap(({ type, suffix, color, layer }) => polygonLayers(`${id}${suffix}`, color, visibility[layer], {
          filter: ['==', ['get', 'GML_TYPE'], type],
          minzoom: GAME_LAND_BOUNDARY_ZOOM,
        }))}
      </GeoJSONSource>
    ))}
    {selection ? <GeoJSONSource id="nc-game-land-selection" data={selection.boundaries} onPress={onPress}>
      {polygonLayers('nc-game-land-selection', GAME_LAND_BOUNDARY_COLOR, showGameLand, { maxzoom: GAME_LAND_BOUNDARY_ZOOM })}
    </GeoJSONSource> : null}
    <Images images={gameLandImages} />
    <GeoJSONSource id="nc-game-land-overview" data={gameLandOverview} onPress={onPress}>
      <Layer id="nc-game-land-icons" type="symbol" maxzoom={GAME_LAND_BOUNDARY_ZOOM}
        layout={{
          ...markerLabelLayout(useEsriFont),
          visibility: overviewVisibility,
          'icon-image': 'ncwrc-game-land',
          'icon-size': 1,
          'text-field': ['get', 'GML_HAB'],
          'text-optional': false,
        }}
        paint={markerLabelPaint} />
    </GeoJSONSource>
  </>;
});

export function MapScreen({user,offline,onError,hunt}:{user:User;offline:boolean;onError:(text:string)=>void;hunt:HuntControls}) {
  const { colors, styles } = useAppTheme();
  const { mapAppearance: { markerColor, showProximityCircle } } = useMapAppearance();
  const { visibility, updateVisibility, ready: layerSettingsReady, error: layerSettingsError } = useMapLayerVisibility();
  const [showMapSettings, setShowMapSettings] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState(MAP_STYLES[0]);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [boundarySelection, setBoundarySelection] = useState<GameLand | null>(null);
  const [mapStatus, setMapStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retry, setRetry] = useState(0);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const viewport = useRef({ center: [-98.5795, 39.8283] as [number, number], zoom: 4, bearing: 0, pitch: 0 });
  const [position,setPosition]=useState<Position|null>(null);
  const latitude = user.sharing_enabled ? position?.latitude : undefined;
  const longitude = user.sharing_enabled ? position?.longitude : undefined;
  const proximityCircle = useMemo(() => JSON.stringify(
    showProximityCircle && latitude !== undefined && longitude !== undefined
      ? createProximityCircle(latitude, longitude, user.alert_radius_m)
      : EMPTY_PROXIMITY_CIRCLE,
  ), [latitude, longitude, showProximityCircle, user.alert_radius_m]);
  const [nearby,setNearby]=useState<NearbyUser[]>([]);
  const [cached,setCached]=useState(false);
  const picked = selection?.kind === 'person' && user.sharing_enabled && !offline ? nearby.find(person => person.id === selection.id) : undefined;
  const [search,setSearch]=useState('');
  const [download,setDownload]=useState('');
  const [packs,setPacks]=useState<{pack_id:string;label:string}[]>([]);
  const camera=useRef<React.ElementRef<typeof Camera>>(null);
  const lastUpload=useRef(0);
  const hasCentered=useRef(false);

  const openGameLand = useCallback<NonNullable<GeoJSONSourceProps['onPress']>>(event => {
    const feature = event.nativeEvent.features[0];
    const props = feature?.properties;
    if (!feature || !props) return;
    const name = typeof props.GML_HAB === 'string' ? props.GML_HAB.trim() : '';
    const land = name ? getGameLand(name) : null;
    event.stopPropagation();
    if (feature.geometry.type === 'Point' && land) {
      setSelection({ kind: 'land', land });
    } else {
      const category = String(props.GML_TYPE || 'Game Land');
      setSelection(gisSelection(category, name || category, props, land ?? undefined));
    }
  }, []);

  const selectFacility = useCallback((category: string, title: string, properties: Record<string, unknown>) => {
    setSelection(gisSelection(category, title, properties));
  }, []);

  const selectRoute = useCallback((routeLayer: RouteLayerKey, title: string, properties: Record<string, unknown>) => {
    setSelection({ ...gisSelection(ROUTE_MAP_LAYERS[routeLayer].label, title, properties), routeLayer });
  }, []);

  const expandFacilityCluster = useCallback((center: [number, number], zoom: number) => {
    hasCentered.current = true;
    camera.current?.easeTo({ center, zoom, duration: 550 });
  }, []);

  function viewGameLandBoundaries(gameLand: GameLand) {
    if (!camera.current) return;
    hasCentered.current = true;
    setBoundarySelection(gameLand);
    setSelection(null);
    camera.current.fitBounds(gameLand.bounds, {
      bearing: 0,
      pitch: 0,
      padding: { top: 38, right: 38, bottom: 38, left: 38 },
      duration: 850,
    });
  }

  // A slow or unreachable tile service must never leave a silent blank map.
  useEffect(() => {
    if (mapStatus !== 'loading') return;
    const timeout = setTimeout(() => setMapStatus('error'), 20000);
    return () => clearTimeout(timeout);
  }, [mapStatus, selectedStyle.id, retry]);

  const updatePosition=useCallback(async (p:Position)=>{
    if (!isValidMapCoordinate(p.latitude, p.longitude)) {
      setPosition(null);
      return;
    }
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
    if (!user.sharing_enabled) {
      setPosition(null);
      return;
    }
    (async()=>{
      // An existing permission is sufficient to keep reading local GPS offline.
      const perm = offline ? await Location.getForegroundPermissionsAsync() : await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      if (perm.status !== 'granted') {
        setPosition(null);
        if (!offline) onError('Location permission denied. Cloud sharing cannot start.');
        return;
      }
      subscription=await Location.watchPositionAsync({accuracy:Location.Accuracy.High,timeInterval:15000,distanceInterval:10},loc=>{
        if(!cancelled) void updatePosition({latitude:loc.coords.latitude,longitude:loc.coords.longitude,accuracy_m:loc.coords.accuracy ?? 100});
      });
      if(cancelled) subscription.remove();
    })().catch(e=>{
      if (!cancelled) {
        setPosition(null);
        onError(String(e));
      }
    });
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

  async function getHuntStartLocation(){
    const perm=await Location.requestForegroundPermissionsAsync();
    if(perm.status!=='granted') throw new Error('Allow location access in your device settings to turn location sharing on.');
    if(!(await Location.hasServicesEnabledAsync())) throw new Error('Turn on your device’s location services to share your location.');
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const fix = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('Couldn’t get a GPS fix. Try again to start a hunt.')), 15000);
        }),
      ]);
      if (!user.sharing_enabled) lastUpload.current=0;
      return fix.coords;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }
  async function requestChat(){
    if(!picked) return;
    const personId = picked.id;
    const showStatus = (status: string) => setSelection(current =>
      current?.kind === 'person' && current.id === personId ? { ...current, status } : current);
    showStatus('Sending request…');
    try {
      await api.requestChat(personId);
      showStatus('Request sent');
    } catch (error) { showStatus(String(error)); }
  }
  async function downloadRegion(){
    if(!position) return onError('Get a GPS fix before downloading a region.');
    const offlineStyle = selectedStyle.mapStyle;
    if(!selectedStyle.allowsOffline || typeof offlineStyle !== 'string') return onError('Configure a licensed offline tile style and EXPO_PUBLIC_ALLOW_OFFLINE_MAPS=true first.');
    setDownload('Starting map download...');
    try{
      // Approx. 5 km each direction. Longitudes account for latitude.
      const latD=0.045, lngD=0.045/Math.max(0.2,Math.cos(position.latitude*Math.PI/180));
      const bounds: [number, number, number, number] = [
    position.longitude - lngD,
    position.latitude - latD,
    position.longitude + lngD,
    position.latitude + latD
  ];
      const label=`${selectedStyle.label} area near ${position.latitude.toFixed(3)}, ${position.longitude.toFixed(3)}`;
      const pack=await OfflineManager.createPack({mapStyle:offlineStyle,minZoom:9,maxZoom:15,bounds,metadata:{name:label}},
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
    try{await api.block(picked.id);setNearby(s=>s.filter(u=>u.id!==picked.id));setSelection(current => current?.kind === 'person' && current.id === picked.id ? null : current);}
    catch(e){onError(String(e));}
  }
  const shown=nearby.filter(u=>u.display_name.toLowerCase().includes(search.trim().toLowerCase()));
  const showStateBoundaries = visibility['state-boundaries'];
  return <ScrollView contentContainerStyle={styles.page} scrollEnabled={scrollEnabled}>
    <Text style={styles.heading}>Nearby map</Text>
    <Text style={styles.pageSub}>Opted-in users within 2 km of your current published location. Proximity alerts use a separate threshold.</Text>
    <View style={[styles.row, styles.mapSpaceBetween]}>
      <LocationSharingButton hunt={hunt} offline={offline} getStartLocation={getHuntStartLocation} endLocation={position ?? undefined}/>
      <Text style={{color:cached?colors.danger:colors.green}}>{cached?'OFFLINE / CACHED':user.sharing_enabled?'LIVE MAP':'SHARING OFF'}</Text>
    </View>
    <View style={styles.card}>
      <Text style={styles.label}>Map type</Text>
      <View style={[styles.row, styles.mapWrap]}>
        {MAP_STYLES.map(option => <Pressable
          key={option.id}
          accessibilityRole="button"
          accessibilityState={{ selected: selectedStyle.id === option.id }}
          style={selectedStyle.id === option.id ? styles.button : styles.outline}
          onPress={() => {
            if (selectedStyle.id === option.id) return;
            setMapStatus('loading');
            setSelectedStyle(option);
          }}>
          <Text style={selectedStyle.id === option.id ? styles.buttonText : styles.outlineText}>{option.label}</Text>
        </Pressable>)}
      </View>
      <Text style={styles.sub}>{selectedStyle.description}</Text>
    </View>
    <View
      onTouchStart={() => setScrollEnabled(false)}
      onTouchEnd={event => { if (!event.nativeEvent.touches.length) setScrollEnabled(true); }}
      onTouchCancel={() => setScrollEnabled(true)}
      style={styles.mapFrame}>
      <Map
        key={retry}
        style={styles.mapFill}
        mapStyle={selectedStyle.mapStyle}
        androidView="texture"
        preferredFramesPerSecond={60}
        dragPan touchZoom doubleTapZoom touchRotate touchPitch compass scaleBar attribution
        onDidFinishLoadingMap={() => setMapStatus('ready')}
        onDidFinishRenderingMapFully={() => setMapStatus('ready')}
        onDidFailLoadingMap={() => { setMapStatus('error'); setScrollEnabled(true); }}
        onRegionDidChange={event => {
          const { center, zoom, bearing, pitch } = event.nativeEvent;
          viewport.current = { center, zoom, bearing, pitch };
          if (zoom >= GAME_LAND_BOUNDARY_ZOOM) setBoundarySelection(null);
        }}>
        <Camera ref={camera} initialViewState={viewport.current} minZoom={2} maxZoom={20} />
        <GeoJSONSource id="us-state-boundaries" data={stateBoundarySource(showStateBoundaries)} onPress={event => {
          const properties = event.nativeEvent.features[0]?.properties;
          if (typeof properties?.state !== 'string') return;
          event.stopPropagation();
          selectFacility('State boundary', properties.state, properties);
        }}>
          <Layer id="us-state-boundaries-line" type="line"
            layout={{ visibility: showStateBoundaries ? 'visible' : 'none' }}
            paint={{ 'line-color': STATE_BOUNDARY_COLOR, 'line-width': 1.5 }} />
        </GeoJSONSource>
        {/* Keep these layers mounted below GIS overlays when the GPS fix or setting changes. */}
        <GeoJSONSource id="my-proximity-circle" data={proximityCircle} tolerance={0}>
          <Layer id="my-proximity-fill" type="fill" paint={{ 'fill-color': markerColor, 'fill-opacity': 0.1 }} />
          <Layer id="my-proximity-outline-halo" type="line"
            paint={{ 'line-color': colors.markerBorder, 'line-opacity': 0.62, 'line-width': 3 }} />
          <Layer id="my-proximity-outline" type="line"
            paint={{ 'line-color': markerColor, 'line-opacity': 0.95, 'line-width': 1.5 }} />
        </GeoJSONSource>
        <GameLandsOverlay selection={boundarySelection} visibility={visibility}
          useEsriFont={selectedStyle.id !== 'custom'} onPress={openGameLand} />
        <MapGameLandRouteLayers visibility={visibility} onSelect={selectRoute} />
        <MapFacilityLayers onSelect={selectFacility} onExpand={expandFacilityCluster} visibility={visibility} useEsriFont={selectedStyle.id !== 'custom'} />
        {latitude !== undefined && longitude !== undefined ? <Marker lngLat={[longitude, latitude]} id="you" accessibilityLabel="Your location" onPress={() => setSelection({ kind: 'self' })}>
          <MapAvatar color={markerColor} foreground={colors.markerBorder} shadowColor={colors.overlay} own />
        </Marker> : null}
        {shown.map(u=><Marker key={u.id} id={u.id} lngLat={[u.longitude,u.latitude]} accessibilityLabel={u.display_name} onPress={()=>setSelection({ kind: 'person', id: u.id })}>
          <MapAvatar color={colors.green} foreground={colors.markerBorder} shadowColor={colors.overlay} />
        </Marker>)}
      </Map>
      <MapSettingsButton onPress={() => {
        setScrollEnabled(true);
        setShowMapSettings(true);
      }} />
      {selection?.kind === 'land' ? <GameLandDetails key={selection.land.name} gameLand={selection.land}
        onClose={() => setSelection(null)} onViewBoundaries={() => viewGameLandBoundaries(selection.land)} /> : null}
      {selection?.kind === 'gis' ? <MapFeatureDetails key={JSON.stringify([selection.routeLayer, selection.title, selection.fields])}
        title={selection.title} subtitle={selection.category !== selection.title ? selection.category : undefined}
        fields={selection.fields} initiallyExpanded={selection.routeLayer !== undefined} onClose={() => setSelection(null)}>
        {selection.land ? <Pressable style={styles.button} accessibilityRole="button"
          onPress={() => { if (selection.land) viewGameLandBoundaries(selection.land); }}>
          <Text style={styles.buttonText}>View Boundaries</Text></Pressable> : null}
      </MapFeatureDetails> : null}
      {selection?.kind === 'self' && user.sharing_enabled && position ? <MapFeatureDetails title={user.display_name} subtitle="Your location"
        fields={[{ label: 'Email', value: user.email }]} onClose={() => setSelection(null)} /> : null}
      {selection?.kind === 'person' && picked ? <MapFeatureDetails key={picked.id} title={picked.display_name}
        subtitle={`${Math.round(picked.distance_m * 3.28084)} ft away`}
        fields={[{ label: 'Last update', value: new Date(picked.updated_at).toLocaleString() }]} onClose={() => setSelection(null)}>
        {selection.status ? <Text accessibilityLiveRegion="polite" style={styles.sub}>{selection.status}</Text> : null}
        {!cached && picked.distance_m <= user.alert_radius_m && selection.status !== 'Request sent' && selection.status !== 'Sending request…'
          ? <Pressable accessibilityRole="button" style={styles.button} onPress={() => void requestChat()}><Text style={styles.buttonText}>Request chat</Text></Pressable> : null}
        <Pressable accessibilityRole="button" style={styles.outline} onPress={() => void blockSelected()}><Text style={styles.outlineText}>Block user</Text></Pressable>
      </MapFeatureDetails> : null}
    </View>
    {showMapSettings ? <MapSettings visibility={visibility} ready={layerSettingsReady} error={layerSettingsError}
      onDone={() => setShowMapSettings(false)}
      onChange={changes => {
        if (changes['game-land'] === false) setBoundarySelection(null);
        setSelection(current => current?.kind === 'gis' && current.routeLayer && changes[current.routeLayer] === false ? null : current);
        updateVisibility(changes);
      }} /> : null}
    <View style={[styles.row, styles.mapSpaceBetween, styles.mapWrap]}>
      <Text style={[styles.pageSub, styles.mapFill]}>Drag to explore · Pinch to zoom · Rotate with two fingers</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Center map on my location"
        accessibilityState={{ disabled: !position }}
        disabled={!position}
        style={[styles.outline, !position ? styles.mapDisabled : null]}
        onPress={() => {
          setBoundarySelection(null);
          if (position) camera.current?.easeTo({ center: [position.longitude, position.latitude], zoom: 14, bearing: 0, pitch: 0, duration: 600 });
        }}>
        <Text style={styles.outlineText}>My location</Text>
      </Pressable>
    </View>
    {boundarySelection ? <View style={[styles.row, styles.mapSpaceBetween]}>
      <Text style={[styles.pageSub, styles.mapFill]}>Showing all tracts of {boundarySelection.name}</Text>
      <Pressable accessibilityRole="button" style={styles.outline} onPress={() => setBoundarySelection(null)}>
        <Text style={styles.outlineText}>Clear selection</Text>
      </Pressable>
    </View> : null}
    {mapStatus === 'loading' ? <View style={styles.row}>
      <ActivityIndicator color={colors.blue} />
      <Text style={styles.pageSub}>Loading {selectedStyle.label.toLowerCase()} tiles…</Text>
    </View> : null}
    {mapStatus === 'error' ? <View style={styles.card} accessibilityLiveRegion="polite">
      <Text style={styles.label}>Map background couldn’t load</Text>
      <Text style={styles.sub}>Your location marker works separately from the map tiles. Check your internet connection, retry, or choose another map type. Downloaded custom maps can work offline.</Text>
      <Pressable style={styles.outline} accessibilityRole="button" onPress={() => { setMapStatus('loading'); setScrollEnabled(true); setRetry(value => value + 1); }}>
        <Text style={styles.outlineText}>Retry map</Text>
      </Pressable>
    </View> : null}
    {cached && <Text style={{color:colors.danger}}>Live nearby users are unavailable. Previously seen user coordinates are hidden while disconnected.</Text>}
    {!user.sharing_enabled && <Text style={styles.pageSub}>Turn location on to share your position and see nearby users.</Text>}
    {offline ? <Text style={styles.pageSub}>Connect to the server to change location sharing.</Text> : null}
    <View style={styles.card}>
      <Text style={styles.label}>Filter map users</Text>
      <TextInput style={styles.input} value={search} onChangeText={setSearch} placeholderTextColor={colors.muted} placeholder="Search display name" onSubmitEditing={()=>void addSearch(user.id,search)}/>
      <Text style={styles.sub}>{shown.length} users shown</Text>
    </View>
    <View style={styles.card}>
      <Text style={styles.label}>Offline maps</Text>
      <Text style={styles.sub}>Downloads apply to the selected map type. Streets, Satellite, and Topographic need an internet connection; offline downloads require a configured provider with offline rights.</Text>
      <Pressable style={styles.outline} disabled={!selectedStyle.allowsOffline} onPress={()=>void downloadRegion()}>
        <Text style={styles.outlineText}>{selectedStyle.allowsOffline?'Download ~10 km map area':'Offline download unavailable for this map type'}</Text>
      </Pressable>
      {!!download && <Text style={styles.sub}>{download}</Text>}
      {packs.map(p=><View key={p.pack_id} style={styles.row}>
        <Text style={[styles.sub, styles.mapFill]}>{p.label}</Text>
        <Pressable onPress={()=>void deleteRegion(p.pack_id)}><Text style={{color:colors.danger}}>Delete</Text></Pressable>
      </View>)}
    </View>
  </ScrollView>;
}
