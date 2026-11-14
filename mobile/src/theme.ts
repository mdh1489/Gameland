import { StyleSheet } from 'react-native';
export const colors = { bg:'#0b1220',panel:'#172235',panel2:'#202e44',text:'#f6f8fc',muted:'#b8c4d4',blue:'#5db3ff',green:'#40d4a2',danger:'#ff8f8f',border:'#304159' };
export const styles = StyleSheet.create({
  root:{flex:1,backgroundColor:colors.bg},
  page:{padding:16,paddingBottom:32,gap:12},
  heading:{color:colors.text,fontSize:23,fontWeight:'700'},
  sub:{color:colors.muted,fontSize:13},
  label:{color:colors.text,fontWeight:'600',fontSize:15},
  text:{color:colors.text},
  input:{borderWidth:1,borderColor:colors.border,backgroundColor:colors.panel,borderRadius:10,paddingHorizontal:12,paddingVertical:11,color:colors.text,fontSize:15},
  button:{backgroundColor:colors.blue,paddingHorizontal:14,paddingVertical:12,borderRadius:10,alignItems:'center',justifyContent:'center'},
  outline:{borderWidth:1,borderColor:colors.border,paddingHorizontal:13,paddingVertical:11,borderRadius:10,alignItems:'center',justifyContent:'center'},
  buttonText:{color:'#071421',fontWeight:'700'},
  outlineText:{color:colors.text,fontWeight:'600'},
  card:{backgroundColor:colors.panel,borderRadius:12,padding:14,gap:8},
  row:{flexDirection:'row',alignItems:'center',gap:10},
  tabs:{flexDirection:'row',gap:6,padding:8,backgroundColor:colors.panel},
  tab:{flex:1,borderRadius:9,alignItems:'center',padding:11},
  tabText:{fontWeight:'600',color:colors.muted},
});
