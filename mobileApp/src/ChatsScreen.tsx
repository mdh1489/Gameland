import React,{useCallback,useEffect,useState} from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { api } from './api';
import { getMessageCache, saveMessageCache } from './db';
import { useAppTheme } from './theme';
import type { Chat,ChatMessage,User } from './types';

export function ChatsScreen({user,offline,onError}:{user:User;offline:boolean;onError:(s:string)=>void}){
  const { colors, styles } = useAppTheme();
  const [chats,setChats]=useState<Chat[]>([]);
  const [selected,setSelected]=useState<Chat|null>(null);
  const [messages,setMessages]=useState<ChatMessage[]>([]);
  const [text,setText]=useState('');
  const refresh=useCallback(async()=>{
    if(offline)return;
    try{setChats(await api.chats());}catch(e){onError(String(e));}
  },[offline,onError]);
  const refreshMessages=useCallback(async()=>{
    if(!selected)return;
    if(offline){setMessages(await getMessageCache(user.id,selected.id));return;}
    try{
      const r=await api.messages(selected.id);
      setMessages(r);
      await saveMessageCache(user.id,selected.id,r);
    }catch(e){onError(String(e));}
  },[offline,onError,selected,user.id]);
  useEffect(()=>{void refresh();const i=setInterval(()=>void refresh(),15000);return()=>clearInterval(i);},[refresh]);
  useEffect(()=>{void refreshMessages();const i=setInterval(()=>void refreshMessages(),6000);return()=>clearInterval(i);},[refreshMessages]);
  async function decide(chat:Chat,action:'accept'|'decline'){
    try{await api.decideChat(chat.id,action);await refresh();setSelected(null);}catch(e){onError(String(e));}
  }
  async function send(){
    if(!selected||!text.trim()||offline)return;
    try{await api.sendMessage(selected.id,text.trim());setText('');await refreshMessages();}catch(e){onError(String(e));}
  }
  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Text style={[styles.heading, {
        textAlign: 'center',
        fontSize: 30
      }]}>Conversations</Text>
      <Text style={styles.pageSub}>Users request a conversation when nearby. The recipient must accept; accepted chats can continue later.</Text>
      {offline && <Text style={{color:colors.danger}}>Offline: showing locally cached messages only. Sending is disabled.</Text>}
      {!selected && chats.map(chat=><View style={styles.card} key={chat.id}>
        <Text style={styles.label}>{chat.other_name}</Text>
        <Text style={styles.sub}>Status: {chat.status}</Text>
        {chat.status==='pending'&&chat.requested_by!==user.id ? <View style={styles.row}>
          <Pressable style={styles.button} disabled={offline} onPress={()=>void decide(chat,'accept')}><Text style={styles.buttonText}>Accept</Text></Pressable>
          <Pressable style={styles.outline} disabled={offline} onPress={()=>void decide(chat,'decline')}><Text style={styles.outlineText}>Decline</Text></Pressable>
        </View> : null}
        {chat.status==='accepted'&&<Pressable style={[styles.secondaryButton, {
          backgroundColor: 'hsl(34.3 43.7% 68.6%)'
        }]} onPress={()=>setSelected(chat)}><Text style={styles.secondaryButtonText}>Open conversation</Text></Pressable>}
      </View>)}
      {!selected && chats.length===0 && <Text style={styles.pageSub}>No conversations yet. Select a nearby user on the map to request a chat.</Text>}
      {selected && <>
        <Pressable style={styles.outline} onPress={()=>setSelected(null)}><Text style={styles.outlineText}>Back to conversations</Text></Pressable>
        <Text style={[styles.label,{color:colors.text}]}>Chat with {selected.other_name}</Text>
        {messages.map(m=><View key={m.id} style={[styles.card,{alignSelf:m.sender_id===user.id?'flex-end':'flex-start',maxWidth:'90%'}]}>
          <Text style={styles.text}>{m.body}</Text>
          <Text style={styles.sub}>{new Date(m.created_at).toLocaleTimeString()}</Text>
        </View>)}
        <TextInput style={styles.input} value={text} onChangeText={setText} placeholder="Type a message" placeholderTextColor={colors.muted} editable={!offline}/>
        <Pressable style={styles.button} disabled={offline} onPress={()=>void send()}><Text style={styles.buttonText}>Send message</Text></Pressable>
      </>}
    </ScrollView>
  );
}
