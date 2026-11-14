import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { api } from './api';
import { setting } from './db';
import { colors, styles } from './theme';
import type { User } from './types';

export function SettingsScreen({user,setUser,offline,onError}:{user:User;setUser:(u:User)=>void;offline:boolean;onError:(e:string)=>void}){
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
  return <ScrollView contentContainerStyle={styles.page}>
    <Text style={styles.heading}>Privacy & proximity</Text>
    <Text style={styles.sub}>These are cloud-backed preferences. Defaults are OFF, and map visibility is independent of proximity distance.</Text>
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
        {feetOptions.map(ft=><Pressable key={ft} disabled={saving||offline} onPress={()=>void modify({alert_radius_m:Math.round(ft*0.3048*100)/100})}
          style={[styles.outline,{backgroundColor:Math.abs(user.alert_radius_m-ft*0.3048)<0.1?colors.blue:colors.panel2}]}>
          <Text style={{color:Math.abs(user.alert_radius_m-ft*0.3048)<0.1?'#071421':colors.text,fontWeight:'600'}}>{ft} ft</Text>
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
    <Text style={styles.sub}>Tracking is foreground-only in this starter. The map screen must be open for regular GPS uploads. Background tracking requires a separate permission and battery/privacy review.</Text>
    <Text style={styles.sub}>Stopping sharing deletes your cloud location immediately when connected. If offline, the server automatically stops advertising your old location after 120 seconds.</Text>
  </ScrollView>;
}
