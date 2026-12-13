import React, { useState } from 'react';
import { FlatList, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { useAppTheme } from '@/src/theme';
import { US_STATES } from '@/src/usStates';

function PickerSheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const { colors, styles } = useAppTheme();
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={{flex:1,justifyContent:'center',padding:20,backgroundColor:colors.overlay + '99'}}>
        <View accessibilityViewIsModal style={[styles.card,{width:'100%',maxWidth:480,maxHeight:'85%',alignSelf:'center'}]}>
          <View style={[styles.row,{justifyContent:'space-between'}]}>
            <Text accessibilityRole="header" style={[styles.label,{flex:1}]}>{title}</Text>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.outline}><Text style={styles.outlineText}>Close</Text></Pressable>
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
}

export function StatePicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { styles, colors } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const selected = US_STATES.find(([code]) => code === value);
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel="Select state" accessibilityState={{expanded:open}} onPress={() => {setSearch('');setOpen(true);}} style={[styles.input,styles.row,{justifyContent:'space-between'}]}>
      <Text style={styles.text}>{selected?.[1] ?? 'Select a state'}</Text><Text style={styles.text}>⌄</Text>
    </Pressable>
    {open ? <PickerSheet title="Select a state" onClose={() => setOpen(false)}>
      <TextInput accessibilityLabel="Search states" placeholder="Search states" placeholderTextColor={colors.muted} value={search} onChangeText={setSearch} style={styles.input} autoCorrect={false}/>
      <FlatList style={{height:360,flexShrink:1}} keyboardShouldPersistTaps="handled" data={US_STATES.filter(([code,name]) => name.toLowerCase().includes(search.trim().toLowerCase()) || code.toLowerCase().includes(search.trim().toLowerCase()))} keyExtractor={item => item[0]}
        ListEmptyComponent={<Text style={styles.sub}>No states match your search.</Text>}
        renderItem={({item:[code,name]}) => <Pressable accessibilityRole="button" accessibilityState={{selected:code===value}} onPress={() => {onChange(code);setOpen(false);}} style={[styles.menuItem,code===value ? styles.menuItemSelected : null]}>
          <Text style={code===value ? styles.menuItemTextSelected : styles.menuItemText}>{name}</Text>
          {code===value ? <Text style={styles.menuItemTextSelected}>✓</Text> : null}
        </Pressable>}/>
    </PickerSheet> : null}
  </>;
}

export function DatePicker({ value, onChange }: {value: Date; onChange: (date: Date) => void}) {
  const {styles, colors} = useAppTheme();
  const [open,setOpen] = useState(false);
  const [month,setMonth] = useState(() => new Date(value.getFullYear(),value.getMonth(),1));
  const days = new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
  const offset = month.getDay();
  const pick = (date: Date) => {
    const next = new Date(value);
    next.setFullYear(date.getFullYear(),date.getMonth(),date.getDate());
    onChange(next);setOpen(false);
  };
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel="Select date" onPress={() => {setMonth(new Date(value.getFullYear(),value.getMonth(),1));setOpen(true);}} style={styles.input}>
      <Text style={styles.text}>{value.toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric'})}</Text>
    </Pressable>
    {open ? <PickerSheet title="Select a date" onClose={() => setOpen(false)}>
      <View style={[styles.row,{justifyContent:'space-between'}]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" style={styles.outline} onPress={() => setMonth(new Date(month.getFullYear(),month.getMonth()-1,1))}><Text style={styles.outlineText}>‹</Text></Pressable>
        <Text style={styles.label}>{month.toLocaleDateString(undefined,{month:'long',year:'numeric'})}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Next month" style={styles.outline} onPress={() => setMonth(new Date(month.getFullYear(),month.getMonth()+1,1))}><Text style={styles.outlineText}>›</Text></Pressable>
      </View>
      <View style={{flexDirection:'row',flexWrap:'wrap'}}>
        {['S','M','T','W','T','F','S'].map((day,i) => <Text key={i} style={[styles.sub,{width:'14.2857%',textAlign:'center',paddingVertical:8}]}>{day}</Text>)}
        {Array.from({length:offset+days},(_,i) => {
          const day = i-offset+1;
          if (day<1) return <View key={i} style={{width:'14.2857%'}}/>;
          const date = new Date(month.getFullYear(),month.getMonth(),day);
          const selected = date.toDateString()===value.toDateString();
          return <Pressable key={i} accessibilityRole="button" accessibilityLabel={date.toDateString()} accessibilityState={{selected}} style={{width:'14.2857%',minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:8,backgroundColor:selected ? colors.primary : colors.panel}} onPress={() => pick(date)}>
            <Text style={[styles.text,{color:selected ? colors.primaryForeground : colors.cardForeground}]}>{day}</Text>
          </Pressable>;
        })}
      </View>
      <Pressable accessibilityRole="button" style={styles.outline} onPress={() => pick(new Date())}><Text style={styles.outlineText}>Today</Text></Pressable>
    </PickerSheet> : null}
  </>;
}
