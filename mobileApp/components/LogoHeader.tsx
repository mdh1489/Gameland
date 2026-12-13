import React from 'react';
import { Image, View } from 'react-native';
import { useAppTheme } from '../src/theme';

// Replace this bundled sample with your own logo image.
const headerImage = require('../assets/images/header-sample.jpg');

export function LogoHeader() {
  const { styles } = useAppTheme();
  return (
    <View style={styles.logoHeader}>
      <Image
        resizeMode="contain"
        style={[styles.logoImage, {
          width: 280,
          height: 206
        }]}
        accessibilityLabel="Sample header image"
        source={{ uri: "https://dd942c2a9f.draftbit.media/1000004334.png" }} />
    </View>
  );
}
