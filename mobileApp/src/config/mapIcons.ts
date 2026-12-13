import type { ImagesProps } from '@maplibre/maplibre-react-native';

export const facilityMapIcons = {
  parking: require('../../assets/map-icons/parking.png') as number,
  camping: require('../../assets/map-icons/camping.png') as number,
  'shooting-range': require('../../assets/map-icons/shooting-range.png') as number,
  'disabled-sportsman-blind': require('../../assets/map-icons/disabled-sportsman-blind.png') as number,
  'waterfowl-blind': require('../../assets/map-icons/waterfowl-blind.png') as number,
} satisfies ImagesProps['images'];
