import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import type { Theme } from './theming/Theme';
import { useTheme } from './theming/ThemeProvider';

// Keep the existing screen style interface backed by the editable themes.
function createScreenTheme(theme: Theme) {
  const c = theme.colors;
  const colors = { ...c, bg:c.background, panel:c.card, panel2:c.secondary, text:c.foreground, muted:c.mutedForeground, blue:c.primary, green:c.success, danger:c.destructive };
  const type = (key: keyof Theme['typography']) => ({
    ...theme.typography[key], fontSize: parseFloat(theme.typography[key].fontSize),
  });
  const styles = StyleSheet.create({
  root:{flex:1,backgroundColor:colors.bg},
  authPage:{flexGrow:1,padding:16,paddingTop:28,gap:16},
  authBody:{flex:1,justifyContent:'center',paddingBottom:200,width:'100%',maxWidth:440,alignSelf:'center',gap:12},
  logoHeader:{alignItems:'center'},
  logoImage:{width:200,height:120,borderRadius:16},
  page:{padding:16,paddingBottom:32,gap:12},
  heading:{...type('h3'),color:colors.text},
  pageSub:{...type('caption'),color:colors.text},
  secondaryButton:{backgroundColor:colors.secondary,paddingHorizontal:14,paddingVertical:12,borderRadius:10,alignItems:'center',justifyContent:'center'},
  secondaryButtonText:{...type('button'),color:colors.secondaryForeground},
  sub:{...type('caption'),color:colors.muted},
  label:{...type('h6'),color:colors.cardForeground},
  text:{...type('body'),color:colors.cardForeground},
  input:{borderWidth:1,borderColor:colors.border,backgroundColor:colors.panel,borderRadius:10,paddingHorizontal:12,paddingVertical:11,...type('body'),color:colors.cardForeground},
  button:{backgroundColor:colors.blue,paddingHorizontal:14,paddingVertical:12,borderRadius:10,alignItems:'center',justifyContent:'center'},
  outline:{backgroundColor:colors.panel,borderWidth:1,borderColor:colors.border,paddingHorizontal:13,paddingVertical:11,borderRadius:10,alignItems:'center',justifyContent:'center'},
  buttonText:{...type('button'),color:theme.colors.primaryForeground},
  outlineText:{...type('button'),fontWeight:theme.typography.h6.fontWeight,color:colors.cardForeground},
  card:{backgroundColor:colors.panel,borderRadius:12,padding:14,gap:8},
  row:{flexDirection:'row',alignItems:'center',gap:10},
  mapSpaceBetween:{justifyContent:'space-between'},
  mapWrap:{flexWrap:'wrap'},
  mapFill:{flex:1},
  mapDisabled:{opacity:0.5},
  mapFrame:{height:410,borderRadius:12,overflow:'hidden',backgroundColor:colors.panel},
  markerSwatches:{flexDirection:'row',flexWrap:'wrap',gap:6},
  markerSwatch:{width:44,height:44,borderRadius:22,borderWidth:2,borderColor:'transparent',alignItems:'center',justifyContent:'center'},
  markerSwatchSelected:{borderColor:colors.cardForeground},
  markerSwatchColor:{width:32,height:32,borderRadius:16},
  navigationHeader:{flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:12,paddingVertical:10,backgroundColor:colors.navigationBackground},
  menuButton:{width:44,height:44,alignItems:'center',justifyContent:'center',borderRadius:10,borderWidth:1,borderColor:colors.navigationForeground},
  hamburger:{gap:5},
  hamburgerLine:{width:20,height:2,borderRadius:1,backgroundColor:colors.navigationForeground},
  navigationIdentity:{flex:1,minWidth:0,gap:2},
  navigationName:{...type('h6'),color:colors.navigationForeground},
  navigationCaption:{...type('caption'),color:colors.navigationForeground},
  navigationLogo:{width:44,height:44},
  navigationLogout:{paddingHorizontal:12,paddingVertical:12,borderRadius:10,backgroundColor:colors.navigationForeground},
  navigationLogoutText:{...type('button'),color:colors.navigationBackground},
  navigationMenu:{backgroundColor:colors.popover,padding:12,gap:4,borderBottomWidth:1,borderColor:colors.border},
  menuName:{...type('h6'),color:colors.popoverForeground,paddingHorizontal:12,paddingVertical:8},
  menuItem:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:44,paddingHorizontal:12,paddingVertical:12,borderRadius:8},
  menuItemSelected:{backgroundColor:colors.secondary},
  menuItemText:{...type('button'),color:colors.popoverForeground},
  menuItemTextSelected:{...type('button'),color:colors.secondaryForeground},
});

  return { colors, styles, theme, type };
}

export function useAppTheme() {
  const theme = useTheme();
  return useMemo(() => createScreenTheme(theme), [theme]);
}
