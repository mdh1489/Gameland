import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { HuntDetailsMap } from '@/components/HuntDetailsMap';
import { ApiError } from './api';
import { loadHuntDetails } from './huntDetails';
import type { HuntDetails } from './huntDetails';
import { formatHuntDuration } from './huntHistory';
import { useAppTheme } from './theme';

const dateFormat = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

function requestError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Your session has expired. Sign in again to view your hunts.';
    if (error.status === 403 || error.status === 404) return 'This hunt is unavailable.';
  }
  return 'Couldn’t load this hunt. Check your connection and try again.';
}

export function HuntDetailsScreen({ huntId, onBack }: { huntId: string; onBack: () => void }) {
  const { colors, styles } = useAppTheme();
  const [hunt, setHunt] = useState<HuntDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [interacting, setInteracting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    loadHuntDetails(huntId, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setHunt(result);
      setLoading(false);
    }).catch((failure: unknown) => {
      if (controller.signal.aborted) return;
      setError(requestError(failure));
      setLoading(false);
      controller.abort();
    });
    return () => controller.abort();
  }, [huntId, attempt]);

  function retry() {
    setError(null);
    setHunt(null);
    setLoading(true);
    setInteracting(false);
    setAttempt(value => value + 1);
  }

  const huntDate = hunt?.startedAt == null ? null : dateFormat.format(hunt.startedAt);
  const endDate = hunt?.endedAt == null ? null : dateFormat.format(hunt.endedAt);
  const endTime = hunt?.endedAt == null ? null : timeFormat.format(hunt.endedAt);
  const stats = hunt ? [
    { label: 'Start time', value: hunt.startedAt === null ? 'Unavailable' : timeFormat.format(hunt.startedAt) },
    { label: 'End time', value: endDate !== null && endDate !== huntDate ? `${endDate}, ${endTime}` : endTime ?? 'Unavailable' },
    { label: 'Duration', value: formatHuntDuration(hunt.durationSeconds) },
    { label: 'GPS points', value: hunt.pointCount?.toLocaleString() ?? 'Unavailable' },
    { label: 'Saved waypoints', value: hunt.waypoints?.length.toLocaleString() ?? 'Unavailable' },
  ] : [];
  const partial = hunt?.routeUnavailable || (hunt !== null && hunt.waypoints === null);
  const showRetry = !!error || partial;

  return (
    <ScrollView scrollEnabled={!interacting} contentContainerStyle={[styles.page, layout.page]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to Hunt History" onPress={onBack} style={[styles.outline, layout.back]}>
        <Text style={styles.outlineText}>‹ Back to Hunt History</Text>
      </Pressable>
      {hunt ? (
        <>
          <View style={layout.title}>
            <Text accessibilityRole="header" style={styles.heading}>{hunt.title}</Text>
            <Text style={styles.pageSub}>{huntDate ?? 'Hunt date unavailable'}</Text>
            {hunt.isDemo ? <Text style={styles.pageSub}>Demo hunt</Text> : null}
          </View>
          <View style={styles.card}>
            <View style={layout.stats}>
              {stats.map(({ label, value }) => (
                <View key={label} style={layout.stat}>
                  <Text style={styles.sub}>{label}</Text>
                  <Text style={styles.label}>{value}</Text>
                </View>
              ))}
            </View>
            {hunt.notes ? (
              <View style={[layout.notes, { borderColor: colors.border }]}>
                <Text accessibilityRole="header" style={styles.label}>Hunt notes</Text>
                <Text selectable style={styles.text}>{hunt.notes}</Text>
              </View>
            ) : null}
          </View>
          <View style={styles.card}>
            <Text accessibilityRole="header" style={styles.label}>Recorded route</Text>
            {hunt.routeUnavailable
              ? <Text accessibilityRole="alert" style={[styles.sub, { color: colors.danger }]}>Couldn’t load the GPS route.</Text>
              : hunt.route === null ? <Text style={styles.sub}>There are too few recorded GPS points to draw a route.</Text> : null}
            {hunt.waypoints === null
              ? <Text accessibilityRole="alert" style={[styles.sub, { color: colors.danger }]}>Couldn’t load saved waypoints.</Text>
              : hunt.waypoints.length === 0 ? <Text style={styles.sub}>No saved waypoints.</Text> : null}
            <HuntDetailsMap hunt={hunt} onInteracting={setInteracting} />
          </View>
        </>
      ) : <Text accessibilityRole="header" style={styles.heading}>Hunt Details</Text>}
      {loading ? <View style={[styles.card, styles.row]} accessibilityLiveRegion="polite">
        <ActivityIndicator color={colors.ring} />
        <Text style={styles.text}>Loading hunt details…</Text>
      </View> : null}
      {error ? <View style={styles.card}>
        <Text accessibilityRole="alert" style={[styles.text, { color: colors.danger }]}>{error}</Text>
      </View> : null}
      {showRetry ? <Pressable accessibilityRole="button" onPress={retry} style={[styles.outline, layout.back]}>
        <Text style={styles.outlineText}>Retry hunt details</Text>
      </Pressable> : null}
    </ScrollView>
  );
}

const layout = StyleSheet.create({
  page: { width: '100%', maxWidth: 760, alignSelf: 'center' },
  back: { alignSelf: 'flex-start' },
  title: { gap: 4, paddingVertical: 4 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  stat: { flexBasis: 104, flexGrow: 1, gap: 3 },
  notes: { gap: 4, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
});
