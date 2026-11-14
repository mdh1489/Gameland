import React,{useCallback,useEffect,useRef,useState} from 'react';
import { ActivityIndicator, Alert,Pressable,SafeAreaView,ScrollView,StatusBar,Text,TextInput,View } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { API_URL,ApiError,api,forgetToken,saveToken,token } from './src/api';
import { clearSessionCache,database,getSetting,setting } from './src/db';
import { AlertsScreen } from './src/AlertsScreen';
import { ChatsScreen } from './src/ChatsScreen';
import { MapScreen } from './src/MapScreen';
import { SettingsScreen } from './src/SettingsScreen';
import { colors,styles } from './src/theme';
import type { User } from './src/types';

Notifications.setNotificationHandler({handleNotification:async()=>({
  shouldShowBanner:true,shouldShowList:true,shouldPlaySound:false,shouldSetBadge:false,
})});

type Tab = 'Map'|'Alerts'|'Chats'|'Settings';
export default function App(){
  const [user,setUser]=useState<User|null>(null);
  const [offline,setOffline]=useState(false);
  const [loading,setLoading]=useState(true);
  const [tab,setTab]=useState<Tab>('Map');
  const [signup,setSignup]=useState(false);
  const [email,setEmail]=useState('');
  const [name,setName]=useState('');
  const [password,setPassword]=useState('');
  const [error,setError]=useState('');
  const [connection,setConnection]=useState<'untested'|'checking'|'ok'|'failed'>('untested');
  const lastAlertId=useRef<number|null>(null);
  const onError=useCallback((message:string)=>setError(message),[]);
  const saveProfile=useCallback(async(u:User)=>{
    setUser(u);
    await setting(u.id,'profile',JSON.stringify(u));
    await setting('device','last-user-id',u.id);
  },[]);

  useEffect(()=>{
    (async()=>{
      try{
        await database();
        if(!(await token()))return;
        try{
          await saveProfile(await api.me());setOffline(false);
        }catch(e){
          if(e instanceof ApiError && e.status===401){await forgetToken();return;}
          const id=await getSetting('device','last-user-id');
          const profile=id?await getSetting(id,'profile'):null;
          if(profile){setUser(JSON.parse(profile) as User);setOffline(true);}
          else await forgetToken();
        }
      }catch(e){onError(String(e));}finally{setLoading(false);}
    })();
  },[saveProfile,onError]);

  useEffect(()=>{
    if(!user||offline)return;
    let mounted=true;
    (async()=>{
      try{
        const perm=await Notifications.getPermissionsAsync();
        if(perm.status!=='granted')return;
        const projectId=Constants.expoConfig?.extra?.eas?.projectId;
        if(!projectId||String(projectId).startsWith('REPLACE_'))return;
        const push=(await Notifications.getExpoPushTokenAsync({projectId})).data;
        if(mounted)await api.registerPushToken(push);
      }catch{/* Push optional in MVP. */}
    })();
    return()=>{mounted=false;};
  },[user?.id,user?.proximity_alerts_enabled,offline]);

  // Poll alerts at the application level, not only on the Alerts screen.
  // This is foreground-only: background push requires separate credentials.
  useEffect(()=>{lastAlertId.current=null;},[user?.id]);
  useEffect(()=>{
    if (!user || offline || !user.proximity_alerts_enabled) return;
    let active=true;
    const poll=async()=>{
      try {
        const list=await api.alerts();
        if (!active) return;
        const newest=list.reduce((id,a)=>Math.max(id,a.id),0);
        if (lastAlertId.current!==null && newest>lastAlertId.current) {
          await Notifications.scheduleNotificationAsync({
            content:{title:'Someone nearby',body:'An opted-in user entered your proximity area.'},
            trigger:null
          }).catch(()=>{});
        }
        lastAlertId.current=newest;
      } catch { /* Offline/intermittent errors are retried on the next poll. */ }
    };
    void poll();
    const interval=setInterval(()=>void poll(),20000);
    return ()=>{active=false;clearInterval(interval);};
  },[user?.id,user?.proximity_alerts_enabled,offline]);

  async function testConnection(){
    try {
      setError(''); setConnection('checking');
      const result = await api.health();
      if (result.status !== 'ok') throw new Error('Unexpected /health response');
      setConnection('ok');
    } catch(e) { setConnection('failed'); onError(String(e)); }
  }
  async function signIn(){
    try{
      setError('');setLoading(true);
      const response=signup?await api.register(email.trim().toLowerCase(),name.trim(),password):await api.login(email.trim().toLowerCase(),password);
      await saveToken(response.access_token);
      await saveProfile(await api.me());
      setPassword('');setOffline(false);
    }catch(e){onError(String(e));}finally{setLoading(false);}
  }
  async function logout(){
    if(user && !offline){
      // Remove cloud location before ending session; logout on a disconnected device can't do so.
      await api.removeLocation().catch(()=>{});
    }
    if(user)await clearSessionCache(user.id);
    await forgetToken();
    await setting('device','last-user-id','');
    setUser(null);setOffline(false);setTab('Map');
  }
  if(loading)return <SafeAreaView style={[styles.root,{justifyContent:'center',alignItems:'center'}]}><ActivityIndicator size="large" color={colors.blue}/></SafeAreaView>;
  if(!user)return <SafeAreaView style={styles.root}>
    <StatusBar barStyle="light-content"/>
    <ScrollView contentContainerStyle={[styles.page,{paddingTop:60}]} keyboardShouldPersistTaps="handled">
      <Text style={styles.heading}>Nearby Starter</Text>
      <Text style={styles.sub}>Android + iOS · GPS map · nearby alerts · chat</Text>
      <View style={styles.card}>
        <Text style={styles.label}>Backend connection</Text>
        <Text style={styles.sub}>{API_URL || 'API URL missing — configure Expo preview environment'}</Text>
        <Text style={{color:connection==='ok'?colors.green:colors.muted}}>
          {connection==='ok'?'Connected to FastAPI':connection==='checking'?'Checking...':connection==='failed'?'Connection failed':'Not tested'}
        </Text>
        <Pressable disabled={connection==='checking'} style={styles.outline} onPress={()=>void testConnection()}>
          <Text style={styles.outlineText}>Test backend connection</Text>
        </Pressable>
      </View>
      <View style={styles.card}>
        <Text style={styles.label}>{signup?'Create account':'Sign in'}</Text>
        <TextInput autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} style={styles.input} placeholder="Email" placeholderTextColor={colors.muted}/>
        {signup&&<TextInput value={name} onChangeText={setName} style={styles.input} placeholder="Display name" placeholderTextColor={colors.muted}/>}
        <TextInput secureTextEntry value={password} onChangeText={setPassword} style={styles.input} placeholder="Password (10+ characters)" placeholderTextColor={colors.muted}/>
        <Pressable style={styles.button} onPress={()=>void signIn()}><Text style={styles.buttonText}>{signup?'Create account':'Sign in'}</Text></Pressable>
        <Pressable style={styles.outline} onPress={()=>{setSignup(v=>!v);setError('');}}><Text style={styles.outlineText}>{signup?'I already have an account':'Create an account'}</Text></Pressable>
      </View>
      {!!error&&<Text style={{color:colors.danger}}>{error}</Text>}
    </ScrollView>
  </SafeAreaView>;

  return <SafeAreaView style={styles.root}>
    <StatusBar barStyle="light-content"/>
    <View style={[styles.row,{paddingHorizontal:16,paddingVertical:10,justifyContent:'space-between'}]}>
      <View style={{flex:1}}><Text style={styles.label}>{user.display_name}</Text><Text style={styles.sub}>{offline?'Offline session — live services unavailable':'Connected account'}</Text></View>
      <Pressable onPress={()=>void logout()} style={styles.outline}><Text style={styles.outlineText}>Logout</Text></Pressable>
    </View>
    <View style={styles.tabs}>{(['Map','Alerts','Chats','Settings'] as const).map(t=><Pressable key={t} onPress={()=>setTab(t)} style={[styles.tab,{backgroundColor:tab===t?colors.panel2:'transparent'}]}><Text style={[styles.tabText,{color:tab===t?colors.text:colors.muted}]}>{t}</Text></Pressable>)}</View>
    <View style={{flex:1}}>
      {tab==='Map'&&<MapScreen user={user} offline={offline} onError={onError}/>}
      {tab==='Alerts'&&<AlertsScreen user={user} offline={offline} onError={onError}/>}
      {tab==='Chats'&&<ChatsScreen user={user} offline={offline} onError={onError}/>}
      {tab==='Settings'&&<SettingsScreen user={user} setUser={u=>void saveProfile(u)} offline={offline} onError={onError}/>}
    </View>
    {!!error&&<Pressable style={{padding:10,backgroundColor:'#4b2531'}} onPress={()=>setError('')}><Text style={{color:'#fff'}}>{error}  ✕</Text></Pressable>}
  </SafeAreaView>;
}
