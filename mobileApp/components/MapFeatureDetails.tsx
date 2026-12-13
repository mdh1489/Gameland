import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '@/src/theme';

export type DetailField = { label: string; value: string };

export function MapFeatureDetails({ title, subtitle, fields, initiallyExpanded = false, children, onClose }: {
  title: string;
  subtitle?: string;
  fields: DetailField[];
  initiallyExpanded?: boolean;
  children?: React.ReactNode;
  onClose: () => void;
}) {
  const { colors, styles } = useAppTheme();
  const [expanded, setExpanded] = useState(initiallyExpanded);
  return <View style={[styles.card, panel.card, { borderColor: colors.border }]}>
    <View style={styles.row}>
      <View style={styles.mapFill}>
        <Text accessibilityRole="header" numberOfLines={expanded ? 3 : 2} style={styles.label}>{title}</Text>
        {subtitle ? <Text style={styles.sub}>{subtitle}</Text> : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Close feature details" onPress={onClose} style={styles.outline}>
        <Text style={styles.outlineText}>Close</Text>
      </Pressable>
    </View>
    {expanded ? <ScrollView nestedScrollEnabled style={panel.scroll} contentContainerStyle={panel.fields}>
      {fields.map(field => <View key={field.label}>
        <Text style={styles.sub}>{field.label}</Text><Text style={styles.text}>{field.value}</Text>
      </View>)}
    </ScrollView> : null}
    <View style={[styles.row, styles.mapWrap]}>
      {children}
      {fields.length > 0 ? <Pressable accessibilityRole="button" accessibilityState={{ expanded }} style={styles.outline}
        onPress={() => setExpanded(value => !value)}>
        <Text style={styles.outlineText}>{expanded ? 'Less detail' : 'Details'}</Text>
      </Pressable> : null}
    </View>
  </View>;
}

const panel = StyleSheet.create({
  card: { position: 'absolute', left: 10, right: 10, bottom: 10, maxWidth: 450, maxHeight: '66%', borderWidth: 1, padding: 12 },
  scroll: { flexShrink: 1, flexGrow: 0 },
  fields: { gap: 8 },
});
