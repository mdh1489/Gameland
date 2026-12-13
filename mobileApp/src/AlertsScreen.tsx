import React,{useCallback,useEffect,useState} from 'react';
import { Pressable,ScrollView,Text,View } from 'react-native';
import { api } from './api';
import { useAppTheme } from './theme';
import type { AlertRecord,User } from './types';

export function AlertsScreen({user,offline,onError}:{user:User;offline:boolean;onError:(s:string)=>void}){
  const { styles } = useAppTheme();
  const [alerts,setAlerts]=useState<AlertRecord[]>([]);
  const refresh=useCallback(async()=>{
    if(offline)return;
    try{
      const next=await api.alerts();
      setAlerts(next);
    }catch(e){onError(String(e));}
  },[offline,user.proximity_alerts_enabled,onError]);
  useEffect(()=>{void refresh();const i=setInterval(()=>void refresh(),20000);return()=>clearInterval(i);},[refresh]);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={[styles.heading, {
        textAlign: 'center',
        fontSize: 30
      }]}>Proximity alerts</Text>
      <Pressable style={[styles.secondaryButton, {
        backgroundColor: 'hsl(34.3 43.7% 68.6%)'
      }]} onPress={()=>void refresh()}><Text style={styles.secondaryButtonText}>Refresh alerts</Text></Pressable>
      {alerts.length===0&&<Text style={styles.pageSub}>No proximity alerts yet. Alerts are triggered from GPS updates and deduplicated for 30 minutes per user pair.</Text>}
      {alerts.map(a=><View key={a.id} style={styles.card}>
        <Text style={styles.label}>{a.other_name} was nearby</Text>
        <Text style={styles.sub}>{new Date(a.created_at).toLocaleString()}</Text>
        <Text style={styles.sub}>Locations are intentionally omitted from alert history.</Text>
      </View>)}
    </ScrollView>
  );
}
