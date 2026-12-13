import React from 'react';
import { Text, View } from 'react-native';
import { waypointType } from '@/src/huntDetails';
import type { HuntDetails } from '@/src/huntDetails';
import { useAppTheme } from '@/src/theme';

export function HuntDetailsMap({ hunt }: { hunt: HuntDetails; onInteracting: (interacting: boolean) => void }) {
  const { styles } = useAppTheme();
  const waypoints = hunt.waypoints ?? [];

  return (
    <View style={styles.card}>
      <Text style={styles.sub}>Open Gameland+ on iOS or Android to view the route map and tap pins.</Text>
      {waypoints.length ? <Text accessibilityRole="header" style={styles.label}>Saved waypoints</Text> : null}
      {waypoints.map(waypoint => (
        <View key={waypoint.id}>
          <Text style={styles.text}>{waypoint.label}</Text>
          {waypoint.kind ? <Text style={styles.sub}>{waypointType(waypoint.kind)}</Text> : null}
          {waypoint.isDemo ? <Text style={styles.sub}>Demo waypoint</Text> : null}
          {waypoint.notes ? <Text style={styles.sub}>{waypoint.notes}</Text> : null}
        </View>
      ))}
    </View>
  );
}
