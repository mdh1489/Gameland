import React from 'react';
import { Pressable, Text } from 'react-native';
import type { HuntLocation } from '@/src/activeHunt';
import { useAppTheme } from '@/src/theme';
import type { HuntControls } from '@/src/useHuntSession';

type Props = {
  hunt: HuntControls;
  offline: boolean;
  getStartLocation: () => Promise<HuntLocation>;
  endLocation?: HuntLocation;
};

export function LocationSharingButton({ hunt, offline, getStartLocation, endLocation }: Props) {
  const { colors, styles } = useAppTheme();
  const { active, busy, toggle } = hunt;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: busy || offline, busy }}
      disabled={busy || offline}
      onPress={() => toggle(getStartLocation, endLocation)}
      style={[styles.button, {
        backgroundColor: active ? colors.locationStop : colors.locationStart,
        opacity: busy || offline ? 0.55 : 1,
      }]}
    >
      <Text style={[styles.buttonText, {
        color: active ? colors.locationStopForeground : colors.locationStartForeground,
      }]}>
        {busy ? 'Updating location…' : active ? 'End Hunt' : 'Start Hunt'}
      </Text>
    </Pressable>
  );
}
