import React from 'react';
import { Pressable, Text } from 'react-native';
import type { GameLand } from '@/src/gameLands';
import { useAppTheme } from '@/src/theme';

import { MapFeatureDetails } from './MapFeatureDetails';

const gisFields = [
  ['County', 'COUNTY'],
  ['Region', 'REGION'],
  ['Tract names', 'GML_TRACT'],
  ['Owner', 'GML_OWN'],
  ['GIS designation', 'GML_DESIG'],
  ['Land type', 'GML_TYPE'],
] as const;

const acreageFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

export function GameLandDetails({ gameLand, onClose, onViewBoundaries }: {
  gameLand: GameLand;
  onClose: () => void;
  onViewBoundaries: () => void;
}) {
  const { styles } = useAppTheme();
  const { name, tracts } = gameLand;

  const fields: { label: string; value: string }[] = gisFields.map(([label, key]) => {
    const values = new Set(tracts.flatMap(tract => {
      const value = tract[key];
      return typeof value === 'string' && value.trim() ? [value.trim()] : [];
    }));
    return { label, value: [...values].sort((a, b) => a.localeCompare(b)).join(', ') };
  });
  const listedAcres = tracts.map(tract => tract.ACRES);
  const totalAcres = listedAcres.every((acres): acres is number => typeof acres === 'number' && Number.isFinite(acres) && acres >= 0)
    ? acreageFormat.format(listedAcres.reduce((total, acres) => total + acres, 0))
    : '';
  fields.splice(2, 0, { label: 'Listed tract acres', value: totalAcres });

  return <MapFeatureDetails title={name} subtitle={`${tracts.length} mapped tract${tracts.length === 1 ? '' : 's'}`}
    fields={fields.filter(field => field.value)} onClose={onClose}>
    <Pressable accessibilityRole="button" style={styles.button} onPress={onViewBoundaries}>
      <Text style={styles.buttonText}>View Boundaries</Text>
    </Pressable>
  </MapFeatureDetails>;
}
