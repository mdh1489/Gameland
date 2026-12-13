import React, { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { MAP_LAYER_GROUPS, setAllMapLayers } from '@/src/mapLayers';
import type { MapLayerVisibility } from '@/src/mapLayers';
import { useAppTheme } from '@/src/theme';

export function MapSettingsButton({ onPress }: { onPress: () => void }) {
  const { colors, styles } = useAppTheme();
  const tile = { borderColor: colors.cardForeground, backgroundColor: colors.panel };
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel="Map Settings"
      onPress={onPress} style={[styles.outline, styles.row, sheet.floatingButton]}
    >
      <View style={sheet.layersIcon} accessible={false}>
        <View style={[sheet.layersTile, sheet.layersBottom, tile]} />
        <View style={[sheet.layersTile, sheet.layersMiddle, tile]} />
        <View style={[sheet.layersTile, tile]} />
      </View>
      <Text style={styles.outlineText}>Map Settings</Text>
    </Pressable>
  );
}

export function MapSettings({ visibility, ready, error, onChange, onDone }: {
  visibility: MapLayerVisibility;
  ready: boolean;
  error: string;
  onChange: (changes: Partial<MapLayerVisibility>) => void;
  onDone: () => void;
}) {
  const { colors, styles } = useAppTheme();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  return (
    <Modal transparent animationType="fade" onRequestClose={onDone} statusBarTranslucent navigationBarTranslucent>
      <SafeAreaProvider style={sheet.fill}>
        <View style={[sheet.fill, { backgroundColor: colors.overlay + '99' }]}>
          <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={onDone} />
          <SafeAreaView style={sheet.safeArea} pointerEvents="box-none">
            <View accessibilityViewIsModal style={[styles.card, sheet.panel]}>
              <View style={sheet.header}>
                <Text accessibilityRole="header" style={styles.heading}>Map Settings</Text>
                <Text style={styles.sub}>Layers appear at their usual zoom levels.</Text>
              </View>
              <ScrollView style={sheet.scroll} contentContainerStyle={sheet.groups}>
                {MAP_LAYER_GROUPS.map(({ title, options }) => {
                  const open = expanded[title] === true;
                  return (
                    <View key={title} style={[sheet.group, { borderColor: colors.border }]}>
                      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
                        onPress={() => setExpanded(current => ({ ...current, [title]: !current[title] }))}
                        style={[styles.row, styles.mapSpaceBetween, sheet.groupHeader, { backgroundColor: colors.panel2 }]}
                      >
                        <Text style={[styles.label, styles.mapFill, { color: colors.secondaryForeground }]}>{title}</Text>
                        <View style={[sheet.chevron, { borderColor: colors.secondaryForeground }, open ? sheet.chevronOpen : null]} />
                      </Pressable>
                      {open ? options.map(({ key, label, detail, colors: swatches, icon }) => (
                        <View key={key} style={[styles.row, sheet.option, { borderColor: colors.border }]}>
                          <View style={sheet.legend}>
                            {icon !== undefined ? <Image source={icon} style={sheet.facilityIcon} /> : (
                              <View style={sheet.swatches}>
                                {swatches?.map(color => <View key={color} style={[sheet.color, { backgroundColor: color }]} />)}
                              </View>
                            )}
                          </View>
                          <View style={styles.mapFill}>
                            <Text style={styles.text}>{label}</Text>
                            {detail ? <Text style={styles.sub}>{detail}</Text> : null}
                          </View>
                          <Switch accessibilityLabel={label} disabled={!ready} value={visibility[key]}
                            onValueChange={value => onChange({ [key]: value })}
                            trackColor={{ false: colors.border, true: colors.secondary }} thumbColor={colors.cardForeground} />
                        </View>
                      )) : null}
                    </View>
                  );
                })}
              </ScrollView>
              {error ? <Text accessibilityRole="alert" style={[styles.sub, { color: colors.danger }]}>{error}</Text> : null}
              <View style={[styles.row, sheet.actions]}>
                <Pressable accessibilityRole="button" disabled={!ready} onPress={() => onChange(setAllMapLayers(true))}
                  style={[styles.outline, styles.mapFill, !ready ? styles.mapDisabled : null]}>
                  <Text style={styles.outlineText}>Show All</Text>
                </Pressable>
                <Pressable accessibilityRole="button" disabled={!ready} onPress={() => onChange(setAllMapLayers(false))}
                  style={[styles.outline, styles.mapFill, !ready ? styles.mapDisabled : null]}>
                  <Text style={styles.outlineText}>Hide All</Text>
                </Pressable>
              </View>
              <Pressable accessibilityRole="button" onPress={onDone} style={styles.button}>
                <Text style={styles.buttonText}>Done</Text>
              </Pressable>
            </View>
          </SafeAreaView>
        </View>
      </SafeAreaProvider>
    </Modal>
  );
}

const sheet = StyleSheet.create({
  fill: { flex: 1 },
  floatingButton: { position: 'absolute', top: 10, left: 10, minHeight: 44, gap: 8, paddingVertical: 8, zIndex: 1 },
  layersIcon: { width: 20, height: 21, position: 'relative' },
  layersTile: {
    position: 'absolute', top: 2, left: 4, width: 12, height: 12, borderWidth: 1.5, borderRadius: 2,
    transform: [{ scaleY: 0.64 }, { rotate: '45deg' }],
  },
  layersMiddle: { top: 6 },
  layersBottom: { top: 10 },
  safeArea: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 12, paddingVertical: 8 },
  panel: { alignSelf: 'center', width: '100%', maxWidth: 520, maxHeight: '94%', gap: 12, padding: 16 },
  header: { gap: 3 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  groups: { gap: 8 },
  group: { borderWidth: 1, borderRadius: 10, overflow: 'hidden' },
  groupHeader: { minHeight: 48, paddingVertical: 8, paddingHorizontal: 12 },
  chevron: { width: 8, height: 8, marginRight: 3, borderRightWidth: 2, borderBottomWidth: 2, transform: [{ rotate: '45deg' }] },
  chevronOpen: { transform: [{ rotate: '225deg' }] },
  option: { minHeight: 50, paddingHorizontal: 10, paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth },
  legend: { width: 30, alignItems: 'center', justifyContent: 'center' },
  swatches: { flexDirection: 'row', gap: 2 },
  color: { width: 8, height: 12, borderRadius: 2 },
  facilityIcon: { width: 24, height: 24 },
  actions: { gap: 8 },
});
