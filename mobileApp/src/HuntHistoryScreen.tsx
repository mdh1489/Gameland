import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { ApiError } from './api';
import { formatHuntDuration, loadHuntHistory } from './huntHistory';
import type { HuntHistoryRecord } from './huntHistory';
import { useAppTheme } from './theme';

const dateFormat = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

function HuntCard({ hunt, selected, onSelect }: {
  hunt: HuntHistoryRecord;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const { colors, styles } = useAppTheme();
  const stats = [
    ...(hunt.completed ? [{ label: 'Duration', value: formatHuntDuration(hunt.durationSeconds) }] : []),
    { label: 'GPS points', value: hunt.gpsPointCount?.toLocaleString() ?? 'Unavailable' },
    { label: 'Saved waypoints', value: hunt.waypointCount?.toLocaleString() ?? 'Unavailable' },
  ];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => onSelect(hunt.id)}
      style={({ pressed }) => [
        styles.card, layout.card,
        { borderColor: selected ? colors.primary : colors.border },
        pressed ? layout.pressed : null,
      ]}
    >
      <View style={layout.cardHeader}>
        <View style={layout.cardTitle}>
          <Text style={styles.label}>{hunt.title}</Text>
          <Text style={styles.sub}>{hunt.startedAt === null ? 'Date unavailable' : dateFormat.format(hunt.startedAt)}</Text>
        </View>
        <View style={layout.cardState}>
          <View style={[layout.status, { backgroundColor: colors.secondary }]}>
            <Text style={[styles.sub, { color: colors.secondaryForeground }]}>{hunt.status}</Text>
          </View>
          {selected ? <Text style={[styles.sub, { color: colors.primary }]}>✓ Selected</Text> : null}
        </View>
      </View>
      <View style={[layout.stats, { borderColor: colors.border }]}>
        {stats.map(({ label, value }) => (
          <View key={label} style={layout.stat}>
            <Text style={styles.sub}>{label}</Text>
            <Text style={styles.label}>{value}</Text>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

export function HuntHistoryScreen({ selectedHuntId, onSelectHunt }: {
  selectedHuntId: string | null;
  onSelectHunt: (id: string) => void;
}) {
  const { colors, styles } = useAppTheme();
  const [hunts, setHunts] = useState<HuntHistoryRecord[]>([]);
  const [phase, setPhase] = useState<'loading' | 'refreshing' | 'idle'>('loading');
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);

  const load = useCallback(async (mode: 'loading' | 'refreshing') => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPhase(mode);
    setError(null);

    try {
      const result = await loadHuntHistory(controller.signal);
      if (!controller.signal.aborted) setHunts(result);
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(err instanceof ApiError && err.status === 401
        ? 'Your session has expired. Sign in again to see your hunts.'
        : 'Couldn’t load hunt history. Check your connection and try again.');
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPhase('idle');
      }
    }
  }, []);

  useEffect(() => {
    void load('loading');
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, [load]);

  const busy = phase !== 'idle';
  const refresh = () => { void load('refreshing'); };

  return (
    <FlatList
      style={styles.mapFill}
      contentContainerStyle={[styles.page, layout.page]}
      data={hunts}
      extraData={selectedHuntId}
      keyExtractor={hunt => hunt.id}
      refreshing={phase === 'refreshing'}
      onRefresh={Platform.OS === 'web' ? undefined : refresh}
      renderItem={({ item }) => (
        <HuntCard hunt={item} selected={item.id === selectedHuntId} onSelect={onSelectHunt} />
      )}
      ListHeaderComponent={
        <View style={layout.header}>
          <View style={layout.headerRow}>
            <Text accessibilityRole="header" style={styles.heading}>Hunt History</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Refresh hunt history"
              disabled={busy}
              onPress={refresh}
              style={[styles.outline, busy ? layout.pressed : null]}
            >
              <Text style={styles.outlineText}>{phase === 'refreshing' ? 'Refreshing…' : 'Refresh'}</Text>
            </Pressable>
          </View>
          {error ? <Text accessibilityRole="alert" style={[styles.pageSub, { color: colors.danger }]}>{error}</Text> : null}
        </View>
      }
      ListEmptyComponent={busy ? (
        <View style={[styles.card, styles.row]} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.text}>Loading hunt history…</Text>
        </View>
      ) : error ? undefined : (
        <View style={styles.card}>
          <Text style={styles.label}>No hunts yet</Text>
          <Text style={styles.sub}>Your saved hunts will appear here.</Text>
        </View>
      )}
    />
  );
}

const layout = StyleSheet.create({
  page: { width: '100%', maxWidth: 680, alignSelf: 'center' },
  header: { gap: 12 },
  headerRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  card: { borderWidth: 1, gap: 12 },
  pressed: { opacity: 0.65 },
  cardHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 8 },
  cardTitle: { flexGrow: 1, flexBasis: 170, gap: 4 },
  cardState: { alignItems: 'flex-end', gap: 4 },
  status: { borderRadius: 8, paddingVertical: 5, paddingHorizontal: 8, maxWidth: '100%' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, gap: 10 },
  stat: { flexGrow: 1, flexBasis: 96, gap: 3 },
});
