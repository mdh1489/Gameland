import React from 'react';
import { GeoJSONSource, Images, Layer } from '@maplibre/maplibre-react-native';
import type { GeoJSONSourceProps, GeoJSONSourceRef } from '@maplibre/maplibre-react-native';
import { facilityMapIcons } from '@/src/config/mapIcons';
import { ESRI_LABEL_FONT, markerLabelLayout, markerLabelPaint } from '@/src/mapStyles';
import type { MapLayerVisibility } from '@/src/mapLayers';
import camping from '@/src/data/gameland-camping-areas.json';
import disabledBlinds from '@/src/data/gameland-disabled-sportsman-blinds.json';
import parking from '@/src/data/gameland-parking-areas.json';
import ranges from '@/src/data/gameland-shooting-ranges.json';
import waterfowlBlinds from '@/src/data/gameland-waterfowl-blinds.json';

type Facility = {
  icon: keyof typeof facilityMapIcons;
  minzoom: number;
  title: string;
  nameField?: string;
  data: { features: { geometry: object; properties: Record<string, unknown> }[] };
};

const facilities: Facility[] = [
  {
    icon: 'parking', minzoom: 12, title: 'Parking',
    data: parking,
  },
  {
    icon: 'camping', minzoom: 12, title: 'Camping',
    data: camping,
  },
  {
    icon: 'shooting-range', minzoom: 11, title: 'Shooting Range',
    nameField: 'RangeName',
    data: ranges,
  },
  {
    icon: 'waterfowl-blind', minzoom: 13, title: 'Waterfowl Blind',
    nameField: 'BLIND_NM',
    data: waterfowlBlinds,
  },
  {
    icon: 'disabled-sportsman-blind', minzoom: 13, title: 'Disabled Sportsman Blind',
    nameField: 'NAME',
    data: disabledBlinds,
  },
];

const facilityHitbox = { top: 6, right: 6, bottom: 6, left: 6 };
const clusterMaxZoom = 10;

type Props = {
  visibility: MapLayerVisibility;
  useEsriFont: boolean;
  onSelect: (category: string, title: string, properties: Record<string, unknown>) => void;
  onExpand: (center: [number, number], zoom: number) => void;
};

export const MapFacilityLayers = React.memo(function MapFacilityLayers({ visibility, useEsriFont, onExpand, onSelect }: Props) {
  const clustered = !visibility['game-land'];
  const source = React.useRef<GeoJSONSourceRef>(null);
  const data = React.useMemo(() => JSON.stringify({
    type: 'FeatureCollection',
    features: facilities.flatMap(({ icon, data: collection }) => visibility[icon]
      ? collection.features.map(feature => ({
        ...feature, properties: { ...feature.properties, facilityIcon: icon },
      }))
      : []),
  }), [visibility]);

  const onPress: NonNullable<GeoJSONSourceProps['onPress']> = async event => {
    const feature = event.nativeEvent.features[0];
    if (!feature || feature.geometry.type !== 'Point') return;
    event.stopPropagation();
    const props = feature.properties;
    if (typeof props?.cluster_id === 'number') {
      const current = source.current;
      if (!current) return;
      const [lng, lat] = feature.geometry.coordinates;
      // If the native cluster index was rebuilt, the first unclustered zoom still reveals the area.
      const zoom = await current.getClusterExpansionZoom(props.cluster_id).catch(() => clusterMaxZoom + 1);
      if (source.current === current) onExpand([lng, lat], zoom);
      return;
    }
    const facility = facilities.find(({ icon }) => icon === props?.facilityIcon);
    if (!facility) return;
    if (!props) return;
    const name: unknown = facility.nameField ? props[facility.nameField] : undefined;
    onSelect(facility.title, typeof name === 'string' && name.trim() ? name.trim() : facility.title, props);
  };

  const id = clustered ? 'facilities-statewide' : 'facilities-detail';
  return <>
    <Images images={facilityMapIcons} />
    <GeoJSONSource key={id} id={id} ref={source} data={data} cluster={clustered}
      clusterRadius={36} clusterMaxZoom={clusterMaxZoom} onPress={onPress} hitbox={facilityHitbox}>
      {facilities.map(({ icon, minzoom, title, nameField }) => (
        <Layer key={icon} id={`${id}-${icon}`} type="symbol" minzoom={clustered ? 0 : minzoom}
          filter={['==', ['get', 'facilityIcon'], icon]}
          layout={{
            ...markerLabelLayout(useEsriFont),
            'text-field': nameField
              ? ['match', ['coalesce', ['get', nameField], ''], ['', ' '], title, ['get', nameField]]
              : title,
            'text-optional': true,
            'icon-image': icon,
            'icon-size': 0.5,
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
          }} paint={markerLabelPaint} />
      ))}
      {clustered ? <Layer id="facilities-cluster-circle" type="circle" filter={['has', 'point_count']}
        paint={{ 'circle-radius': 15, 'circle-color': '#22543D', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.5 }} /> : null}
      {clustered ? <Layer id="facilities-cluster-count" type="symbol" filter={['has', 'point_count']}
        layout={{ 'text-field': ['to-string', ['get', 'point_count']], 'text-size': 12,
          ...(useEsriFont ? { 'text-font': [ESRI_LABEL_FONT] } : {}), 'text-allow-overlap': true }}
        paint={{ 'text-color': '#ffffff' }} /> : null}
    </GeoJSONSource>
  </>;
});
