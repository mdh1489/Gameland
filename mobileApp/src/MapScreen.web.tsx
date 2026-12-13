import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { LocationSharingButton } from '@/components/LocationSharingButton';
import { useAppTheme } from './theme';
import type { User } from './types';
import type { HuntControls } from './useHuntSession';
import type { HuntLocation } from './activeHunt';

function getHuntStartLocation(): Promise<HuntLocation> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.reject(new Error('Location is unavailable in this browser. Open the mobile app to start a hunt.'));
  }
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(({ coords }) => resolve(coords), error => {
      reject(new Error(error.code === 1
        ? 'Allow location access in your browser to start a hunt.'
        : 'Couldn’t get your current location. Try again to start a hunt.'));
    }, { timeout: 12000 });
  });
}

export function MapScreen({user, offline, hunt}: { user: User; offline: boolean; onError: (text: string) => void; hunt: HuntControls }) {
  const { colors, styles } = useAppTheme();
  return (
    <ScrollView contentContainerStyle={styles.page} className={"pt-0 h-[872px]"}>
      <Text style={[styles.heading, {
        textAlign: 'center',
        fontSize: 30
      }]}>Nearby map</Text>
      <View style={styles.card}>
        <Text style={styles.label}>Map available in the mobile app</Text>
        <Text style={styles.sub}>
          This app uses a native map that cannot run in the web preview. Open a Pro iOS or Android simulator, or use Publishing → Testing Builds to try the map and location sharing.
        </Text>
        <Text style={styles.sub}>The web preview uses your location to start a hunt. Live GPS sharing requires the mobile app. Alerts, chats, and settings remain available when connected to your backend.</Text>
      </View>
      <View style={styles.card}>
        <LocationSharingButton hunt={hunt} offline={offline} getStartLocation={getHuntStartLocation} />
        <Text style={[styles.sub, {color: colors.cardForeground}]}>
          {offline ? 'Connect to the server to start or end a hunt.' : `Location sharing is ${user.sharing_enabled ? 'on' : 'off'}. Live GPS sharing requires the mobile app.`}
        </Text>
      </View>
    </ScrollView>
  );
}
