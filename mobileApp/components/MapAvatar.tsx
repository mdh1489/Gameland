import React from 'react';
import { StyleSheet, View } from 'react-native';

export const MapAvatar = React.memo(function MapAvatar({ color, foreground, shadowColor, own = false }: {
  color: string;
  foreground: string;
  shadowColor: string;
  own?: boolean;
}) {
  return (
    <View style={[styles.frame, own ? [styles.own, { borderColor: color }] : null]}>
      <View style={[styles.bubble, { backgroundColor: color, borderColor: foreground, shadowColor }]}>
        <View style={[styles.head, { backgroundColor: foreground }]} />
        <View style={[styles.shoulders, { backgroundColor: foreground }]} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  frame: { alignItems: 'center', justifyContent: 'center' },
  own: { borderWidth: 1.5, borderRadius: 21, padding: 2 },
  bubble: {
    width: 32, height: 32, borderRadius: 16, borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center', gap: 1,
    shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.32, shadowRadius: 2.5, elevation: 3,
  },
  head: { width: 8, height: 8, borderRadius: 4 },
  shoulders: { width: 15, height: 8, borderTopLeftRadius: 7, borderTopRightRadius: 7, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
});
