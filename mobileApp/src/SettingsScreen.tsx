import React, { useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { api } from './api';
import { setting } from './db';
import { useAppearance, useMapAppearance } from './theming/ThemeProvider';
import { useAppTheme } from './theme';
import { MARKER_COLORS } from './mapAppearance';
import { METERS_PER_FOOT } from './proximityCircle';
import type { User } from './types';

export function SettingsScreen({user,setUser,offline,onError}:{user:User;setUser:(u:User)=>void;offline:boolean;onError:(e:string)=>void}){
  const { colors, styles, theme } = useAppTheme();
  const appearance = useAppearance();
  const { mapAppearance, updateMapAppearance, disabled: mapPreferencesDisabled, error: mapPreferencesError } = useMapAppearance();
  const selectedMarkerColor = MARKER_COLORS.find(({ color }) => color === mapAppearance.markerColor)?.name;
  const [saving,setSaving]=useState(false);
  async function modify(changes:Partial<Pick<User,'sharing_enabled'|'proximity_alerts_enabled'|'alert_radius_m'|'allow_chat_requests'>>) {
    if(offline){onError('Settings require a connection. A sharing change cannot reach the cloud while offline; previously published locations expire after 2 minutes.');return;}
    try{
      setSaving(true);
      if(changes.proximity_alerts_enabled===true){await Notifications.requestPermissionsAsync();}
      const updated=await api.settings(changes);
      setUser(updated);
      await setting(user.id,'profile',JSON.stringify(updated));
    }catch(e){onError(String(e));}finally{setSaving(false);}
  }
  const feetOptions=[100,200,500,1000];
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={[styles.heading, {
        textAlign: 'center',
        fontSize: 30,
        fontWeight: 600
      }]}>Settings</Text>
      <View style={styles.card}>
        <Text style={styles.label}>Appearance</Text>
        <View style={[styles.row, {justifyContent:'space-between'}]}>
          <View style={{flex:1}}>
            <Text style={styles.text}>Dark theme</Text>
            <Text style={styles.sub}>Saved on this device, including when you’re offline.</Text>
          </View>
          <Switch accessibilityLabel="Dark theme" disabled={appearance.saving} value={theme.name === 'dark'} onValueChange={dark => void appearance.setTheme(dark ? 'dark' : 'light')} trackColor={{false:colors.border,true:colors.secondary}} thumbColor={colors.cardForeground}/>
        </View>
        {appearance.error ? <Text accessibilityRole="alert" style={{color:colors.danger}}>{appearance.error}</Text> : null}
        <Text accessibilityRole="header" style={styles.label}>My Map Marker Color</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel="My Map Marker Color" style={styles.markerSwatches}>
          {MARKER_COLORS.map(({ name, color }) => {
            const checked = mapAppearance.markerColor === color;
            return (
              <Pressable key={color} accessibilityRole="radio" accessibilityLabel={name}
                aria-checked={checked} disabled={mapPreferencesDisabled}
                onPress={() => void updateMapAppearance({ markerColor: color })}
                style={[styles.markerSwatch, checked ? styles.markerSwatchSelected : null]}>
                <View style={[styles.markerSwatchColor, { backgroundColor: color }]} />
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.sub}>{selectedMarkerColor} · Saved on this device.</Text>
        <View style={[styles.row, styles.mapSpaceBetween]}>
          <View style={styles.mapFill}>
            <Text style={styles.text}>Show proximity circle</Text>
            <Text style={styles.sub}>Shows your alert radius around your location on the mobile map.</Text>
          </View>
          <Switch accessibilityLabel="Show proximity circle" disabled={mapPreferencesDisabled}
            value={mapAppearance.showProximityCircle}
            onValueChange={showProximityCircle => void updateMapAppearance({ showProximityCircle })}
            trackColor={{ false: colors.border, true: colors.secondary }} thumbColor={colors.cardForeground} />
        </View>
        {mapPreferencesError ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{mapPreferencesError}</Text> : null}
      </View>
      <Text style={[styles.heading, {
        fontSize: 30,
        textAlign: 'center'
      }]}>Privacy & proximity</Text>
      <Text style={[styles.pageSub, {
        textAlign: 'center'
      }]}>These are cloud-backed preferences. Defaults are OFF, and map visibility is independent of proximity distance.</Text>
      <View style={styles.card}>
        <View style={[styles.row,{justifyContent:'space-between'}]}>
          <View style={{flex:1}}><Text style={styles.label}>Share my GPS location</Text><Text style={styles.sub}>Allow opted-in users in your map area to see your current position.</Text></View>
          <Switch disabled={saving||offline} value={user.sharing_enabled} onValueChange={v=>void modify({sharing_enabled:v})}/>
        </View>
      </View>
      <View style={styles.card}>
        <View style={[styles.row,{justifyContent:'space-between'}]}>
          <View style={{flex:1}}><Text style={styles.label}>Proximity alerts</Text><Text style={styles.sub}>Notify me when another sharing user comes close.</Text></View>
          <Switch disabled={saving||offline} value={user.proximity_alerts_enabled} onValueChange={v=>void modify({proximity_alerts_enabled:v})}/>
        </View>
        <Text style={styles.label}>My alert / chat radius</Text>
        <View style={[styles.row,{flexWrap:'wrap'}]}>
          {feetOptions.map(ft=><Pressable key={ft} disabled={saving||offline} onPress={()=>void modify({alert_radius_m:Math.round(ft*METERS_PER_FOOT*100)/100})}
            style={[styles.outline,{backgroundColor:Math.abs(user.alert_radius_m-ft*METERS_PER_FOOT)<0.1?colors.blue:colors.panel2}]}>
            <Text style={{color:Math.abs(user.alert_radius_m-ft*METERS_PER_FOOT)<0.1?colors.primaryForeground:colors.secondaryForeground,fontWeight:styles.label.fontWeight}}>{ft} ft</Text>
          </Pressable>)}
        </View>
        <Text style={styles.sub}>Current: {Math.round(user.alert_radius_m*3.28084)} feet. Your radius does not hide map users.</Text>
      </View>
      <View style={styles.card}>
        <View style={[styles.row,{justifyContent:'space-between'}]}>
          <View style={{flex:1}}><Text style={styles.label}>Allow chat requests</Text><Text style={styles.sub}>Others can request a conversation when close enough. You must accept before messages arrive.</Text></View>
          <Switch disabled={saving||offline} value={user.allow_chat_requests} onValueChange={v=>void modify({allow_chat_requests:v})}/>
        </View>
      </View>
      <Text style={styles.pageSub}>Tracking is foreground-only in this starter. The map screen must be open for regular GPS uploads. Background tracking requires a separate permission and battery/privacy review.</Text>
      <Text style={styles.pageSub}>Stopping sharing deletes your cloud location immediately when connected. If offline, the server automatically stops advertising your old location after 120 seconds.</Text>
    </ScrollView>
  );
}
