import "./global.css";
import { ThemeProvider } from "./src/theming/ThemeProvider";
import { useFonts, AnekTamil_400Regular } from '@expo-google-fonts/dev';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  View,
  Image,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView, initialWindowMetrics } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { API_URL,ApiError,api,forgetToken,saveToken,token } from './src/api';
import { clearSessionCache,database,getSetting,setting } from './src/db';
import { AlertsScreen } from './src/AlertsScreen';
import { ChatsScreen } from './src/ChatsScreen';
import { HuntDetailsScreen } from './src/HuntDetailsScreen';
import { HuntHistoryScreen } from './src/HuntHistoryScreen';
import { MapScreen } from './src/MapScreen';
import { HuntingFormScreen } from './src/HuntingFormScreen';
import { SettingsScreen } from './src/SettingsScreen';
import { useAppTheme } from './src/theme';
import { useHuntSession } from './src/useHuntSession';
import type { User } from './src/types';
import { LogoHeader } from './components/LogoHeader';

if (Platform.OS !== 'web') Notifications.setNotificationHandler({handleNotification:async()=>({
  shouldShowBanner:true,shouldShowList:true,shouldPlaySound:false,shouldSetBadge:false,
})});

type Tab = 'Map'|'Alerts'|'Chats'|'Hunt History'|'Hunt Details'|'Local Laws'|'Report a Harvest'|'Settings';
function AppContent(){
  const { colors, styles, theme, type } = useAppTheme();
  const [user,setUser]=useState<User|null>(null);
  const [offline,setOffline]=useState(false);
  const [loading,setLoading]=useState(true);
  const [tab,setTab]=useState<Tab>('Map');
  const [selectedHuntId,setSelectedHuntId]=useState<string|null>(null);
  const activeDestination = tab === 'Hunt Details' ? 'Hunt History' : tab;
  const [menuOpen,setMenuOpen]=useState(false);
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
  const huntSession = useHuntSession(user?.id, offline, saveProfile, onError);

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
    if(Platform.OS === 'web'||!user||offline)return;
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
    if (Platform.OS === 'web' || !user || offline || !user.proximity_alerts_enabled) return;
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

  const [fontsLoaded] = useFonts({
    AnekTamil_400Regular
  });

  if (!fontsLoaded) {
    return null;
  }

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
    const pendingHunt = huntSession.pauseForLogout();
    if (!pendingHunt) return;
    try {
      await pendingHunt;
      if(user && !offline){
        // Remove cloud location before ending session; logout on a disconnected device can't do so.
        await api.removeLocation().catch(()=>{});
      }
      if(user)await clearSessionCache(user.id);
      await forgetToken();
      await setting('device','last-user-id','');
      setSelectedHuntId(null);
      setUser(null);setOffline(false);setTab('Map');setMenuOpen(false);
    } finally {
      huntSession.resume();
    }
  }
  if(loading)return <SafeAreaView style={[styles.root,{justifyContent:'center',alignItems:'center'}]}><ActivityIndicator size="large" color={colors.blue}/></SafeAreaView>;
  if(!user)return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle={theme.name === 'dark' ? 'light-content' : 'dark-content'}/>
      <ScrollView
        contentContainerStyle={styles.authPage}
        keyboardShouldPersistTaps="handled"
        style={{backgroundColor:colors.authBackground}}>
        <LogoHeader />
        <View style={[styles.authBody, {
          paddingBottom: 367
        }]}>
        <View style={[styles.card, {
          backgroundColor: colors.authCard
        }]}>
          <Text style={[styles.label, {
            textAlign: 'center',
            ...type('h4'),
            color: colors.authForeground
          }]}>{signup?'Create account':'Sign in'}</Text>
          <TextInput autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} style={styles.input} placeholder="Email" placeholderTextColor={colors.muted}/>
          {signup&&<TextInput value={name} onChangeText={setName} style={styles.input} placeholder="Display name" placeholderTextColor={colors.muted}/>}
          <TextInput secureTextEntry value={password} onChangeText={setPassword} style={styles.input} placeholder="Password (10+ characters)" placeholderTextColor={colors.muted}/>
          <Pressable style={[styles.button, {
            backgroundColor: colors.authPrimary
          }]} onPress={()=>void signIn()}><Text style={[styles.buttonText,{color:colors.authPrimaryForeground}]}>{signup?'Create account':'Sign in'}</Text></Pressable>
          <Pressable style={[styles.outline, {
            backgroundColor: colors.authSecondary
          }]} onPress={()=>{setSignup(v=>!v);setError('');}}><Text style={[styles.outlineText,{color:colors.authSecondaryForeground}]}>{signup?'I already have an account':'Create an account'}</Text></Pressable>
        </View>
        {!!error&&<Text style={{color:colors.danger}}>{error}</Text>}
        </View>
      </ScrollView>
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle={theme.name === 'dark' ? 'light-content' : 'dark-content'}/>
      <View style={[styles.navigationHeader, {
        paddingTop: 4,
        paddingBottom: 0,
        marginTop: 0,
        height: 97,
        gap: 4,
        display: "flex",
        borderWidth: 4,
        borderColor: theme.name === 'dark' ? colors.navigationBackground : colors.card
      }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          accessibilityState={{expanded:menuOpen}}
          onPress={()=>setMenuOpen(open=>!open)}
          style={styles.menuButton}>
          <View style={styles.hamburger}>
            <View style={styles.hamburgerLine}/>
            <View style={styles.hamburgerLine}/>
            <View style={styles.hamburgerLine}/>
          </View>
        </Pressable>
        <View style={styles.navigationIdentity}></View>
        <Image
          source={theme.name === 'dark'
            ? require('./assets/images/deer-logo.png') as number
            : { uri: 'https://dd942c2a9f.draftbit.media/Deerimage2.png' }}
          accessibilityLabel="Deer logo"
          resizeMode="contain"
          style={[styles.navigationLogo, {
            width: 258
          }]}
        />
        <Pressable accessibilityRole="button" onPress={()=>void logout()} style={styles.navigationLogout}>
          <Text style={styles.navigationLogoutText}>Logout</Text>
        </Pressable>
      </View>
      {menuOpen ? (
        <ScrollView style={{
          maxHeight:360,
          flexShrink:1,
          backgroundColor: "#ffffff"
        }} contentContainerStyle={styles.navigationMenu}>
          <Text numberOfLines={1} style={[styles.menuName, {
            color: colors.primaryForeground,
            fontFamily: "AnekTamil_400Regular",
            backgroundColor: colors.blue,
            borderTopLeftRadius: 8,
            borderBottomLeftRadius: 8,
            borderTopRightRadius: 8,
            borderBottomRightRadius: 8
          }]}>{user.display_name}</Text>
          {(['Map','Alerts','Chats','Hunt History','Local Laws','Report a Harvest','Settings'] as const).map(destination=>(
            <Pressable
              key={destination}
              accessibilityRole="button"
              accessibilityState={{selected:activeDestination===destination}}
              onPress={()=>{setTab(destination);setMenuOpen(false);}}
              style={[styles.menuItem, activeDestination===destination ? styles.menuItemSelected : null, {
                backgroundColor: "#ffffff"
              }]}>
              <Text style={[
                styles.menuItemText,
                activeDestination===destination ? styles.menuItemTextSelected : null,
                {
                  color: "#000000"
                }
              ]}>{destination}</Text>
              {activeDestination===destination ? <Text style={styles.menuItemTextSelected}>✓</Text> : null}
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <View style={{flex:1}}>
        {tab==='Map'&&<MapScreen user={user} offline={offline} onError={onError} hunt={huntSession.controls}/>}
        {tab==='Alerts'&&<AlertsScreen user={user} offline={offline} onError={onError}/>}
        {tab==='Chats'&&<ChatsScreen user={user} offline={offline} onError={onError}/>}
        {activeDestination==='Hunt History' ? (
          <View className={tab==='Hunt Details' ? 'hidden' : 'flex-1'}>
            <HuntHistoryScreen key={user.id} selectedHuntId={selectedHuntId} onSelectHunt={id=>{
              setSelectedHuntId(id);
              setTab('Hunt Details');
            }}/>
          </View>
        ) : null}
        {tab==='Hunt Details' && selectedHuntId !== null ? <HuntDetailsScreen key={selectedHuntId}
          huntId={selectedHuntId} onBack={()=>{setTab('Hunt History');setMenuOpen(false);}}/> : null}
        {tab==='Local Laws' ? <HuntingFormScreen key="laws" kind="laws"/> : null}
        {tab==='Report a Harvest' ? <HuntingFormScreen key="harvest" kind="harvest"/> : null}
        {tab==='Settings'&&<SettingsScreen user={user} setUser={u=>void saveProfile(u)} offline={offline} onError={onError}/>}
      </View>
      {!!error&&<Pressable style={{padding:10,backgroundColor:colors.notification}} onPress={()=>setError('')}><Text style={{color:colors.notificationForeground}}>{error}  ✕</Text></Pressable>}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <ThemeProvider>
        <AppContent />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
