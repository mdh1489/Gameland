import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { StatePicker, DatePicker } from '@/components/FormPickers';
import { detectLocationState } from './locationState';
import { useAppTheme } from './theme';
import { US_STATES } from './usStates';

export function HuntingFormScreen({ kind }: { kind: 'laws' | 'harvest' }) {
  const { styles, colors } = useAppTheme();
  const harvest = kind === 'harvest';
  const [state,setState] = useState('');
  const [date,setDate] = useState(() => new Date());
  const [hour,setHour] = useState(() => String(new Date().getHours()).padStart(2,'0'));
  const [minute,setMinute] = useState(() => String(new Date().getMinutes()).padStart(2,'0'));
  const [locating,setLocating] = useState(true);
  const [locationNote,setLocationNote] = useState('');
  const [goMessage,setGoMessage] = useState('');
  const manuallySelected = useRef(false);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (active && !manuallySelected.current) {setLocating(false);setLocationNote('Location is taking a while. Select your state below.');}
    },15000);
    detectLocationState().then(next => {
      if (active && !manuallySelected.current) {
        setState(next);
        setGoMessage('');
        setLocationNote('State selected from your current location. You can change it below.');
      }
    }).catch(error => {
      if (active && !manuallySelected.current) setLocationNote(error instanceof Error ? error.message : 'Location unavailable. Select your state below.');
    }).finally(() => {clearTimeout(timer);if (active) setLocating(false);});
    return () => {active=false;clearTimeout(timer);};
  },[]);

  function go() {
    const selected = US_STATES.find(([code]) => code === state);
    if (!selected) {
      setGoMessage('Select a state to continue.');
      return;
    }
    if (harvest && state !== 'NC') {
      setGoMessage(`Harvest reporting for ${selected[1]} is coming soon.`);
      return;
    }
    const url = harvest
      ? 'https://gooutdoorsnorthcarolina.com/'
      : `https://www.eregulations.com/${selected[1].toLowerCase().replace(/\s+/g, '')}`;
    setGoMessage('');
    void Linking.openURL(url).catch(() => setGoMessage('Couldn’t open the website. Try again.'));
  }
  const validTime = /^\d{1,2}$/.test(hour) && Number(hour)<=23 && /^\d{1,2}$/.test(minute) && Number(minute)<=59;
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page,{width:'100%',maxWidth:640,alignSelf:'center'}]}>
      <Text accessibilityRole="header" style={[styles.heading, {
        fontWeight: 600,
        fontSize: 30,
        textAlign: 'center'
      }]}>{harvest ? 'Report a Harvest' : 'Local Laws'}</Text>
      <Text style={[styles.pageSub, {
        textAlign: 'center'
      }]}>{harvest ? 'Choose where and when you harvested.' : 'Choose a state and date for local hunting regulations.'}</Text>
      <View style={styles.card}>
        <Text style={styles.label}>State</Text>
        {locating ? <View style={styles.row}><ActivityIndicator color={colors.blue}/><Text style={[styles.sub,{flex:1}]}>Finding your state…</Text></View> : null}
        {locationNote ? <Text style={styles.sub}>{locationNote}</Text> : null}
        <StatePicker value={state} onChange={next => {manuallySelected.current=true;setLocating(false);setLocationNote('');setGoMessage('');setState(next);}}/>
        <Text style={[styles.label,{marginTop:12}]}>{harvest ? 'Date harvested' : 'Date'}</Text>
        <DatePicker value={date} onChange={setDate}/>
        {harvest ? <>
          <Text style={[styles.label,{marginTop:12}]}>Time harvested</Text>
          <View style={styles.row}>
            <TextInput accessibilityLabel="Hour harvested, 0 to 23" keyboardType="number-pad" maxLength={2} value={hour} onChangeText={setHour} style={[styles.input,{width:74,textAlign:'center'}]}/>
            <Text style={styles.text}>:</Text>
            <TextInput accessibilityLabel="Minute harvested, 0 to 59" keyboardType="number-pad" maxLength={2} value={minute} onChangeText={setMinute} style={[styles.input,{width:74,textAlign:'center'}]}/>
          </View>
          <Text style={styles.sub}>24-hour time · Your device’s local time zone.</Text>
          {!validTime ? <Text accessibilityRole="alert" style={{color:colors.danger}}>Enter an hour from 00–23 and minutes from 00–59.</Text> : null}
        </> : null}
      </View>
      <View style={styles.card}>
        <Pressable accessibilityRole="button" onPress={go} style={styles.button}><Text style={styles.buttonText}>Go</Text></Pressable>
        {goMessage ? <Text accessibilityRole="alert" style={styles.sub}>{goMessage}</Text> : null}
      </View>
    </ScrollView>
  );
}
