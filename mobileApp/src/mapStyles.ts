import type { MapProps, SymbolLayerSpecification } from '@maplibre/maplibre-react-native';

export type MapStyleOption = {
  id: string;
  label: string;
  description: string;
  mapStyle: MapProps['mapStyle'];
  allowsOffline: boolean;
};

export const ESRI_LABEL_FONT = 'Arial Regular';

export function markerLabelLayout(useEsriFont: boolean): SymbolLayerSpecification['layout'] {
  return {
    ...(useEsriFont ? { 'text-font': [ESRI_LABEL_FONT] } : {}),
    'text-size': 12,
    'text-variable-anchor': ['top', 'bottom', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'],
    'text-radial-offset': 1.2,
    'text-justify': 'auto',
    'text-padding': 1,
    'text-allow-overlap': false,
  };
}

export const markerLabelPaint = {
  'text-color': '#15261d', 'text-halo-color': '#ffffff', 'text-halo-width': 1.5,
};

// The raster basemaps use these glyphs for overlay labels.
function rasterStyle(service: string, attribution: string): MapProps['mapStyle'] {
  return {
    version: 8,
    glyphs: 'https://basemaps.arcgis.com/arcgis/rest/services/World_Basemap_v2/VectorTileServer/resources/fonts/{fontstack}/{range}.pbf',
    sources: {
      basemap: {
        type: 'raster',
        tiles: [`https://services.arcgisonline.com/ArcGIS/rest/services/${service}/MapServer/tile/{z}/{y}/{x}`],
        tileSize: 256,
        minzoom: 0,
        maxzoom: 19,
        attribution,
      },
    },
    layers: [{ id: 'basemap', type: 'raster', source: 'basemap', paint: { 'raster-fade-duration': 200 } }],
  };
}

const configuredStyle = process.env.EXPO_PUBLIC_MAP_STYLE_URL?.trim();
// Older app configurations used the low-detail demo style; migrate those to Streets too.
const customStyle = configuredStyle && !configuredStyle.includes('demotiles.maplibre.org') ? configuredStyle : null;

export const MAP_STYLES: MapStyleOption[] = [
  ...(customStyle ? [{
    id: 'custom', label: 'Custom', description: 'Your configured map provider.', mapStyle: customStyle,
    allowsOffline: process.env.EXPO_PUBLIC_ALLOW_OFFLINE_MAPS === 'true',
  }] : []),
  {
    id: 'streets', label: 'Streets', description: 'Roads, places, and local landmarks.', allowsOffline: false,
    mapStyle: rasterStyle('World_Street_Map', 'Sources: Esri, HERE, Garmin, USGS, Intermap, INCREMENT P, NRCan, Esri Japan, METI, Esri China (Hong Kong), Esri Korea, Esri (Thailand), NGCC, © OpenStreetMap contributors, and the GIS User Community'),
  },
  {
    id: 'satellite', label: 'Satellite', description: 'Aerial imagery of buildings, fields, and forests.', allowsOffline: false,
    mapStyle: rasterStyle('World_Imagery', 'Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community'),
  },
  {
    id: 'topo', label: 'Topographic', description: 'Terrain shading, elevation contours, roads, and trails where available.', allowsOffline: false,
    mapStyle: rasterStyle('World_Topo_Map', 'Sources: Esri, HERE, Garmin, Intermap, increment P Corp., GEBCO, USGS, FAO, NPS, NRCAN, GeoBase, IGN, Kadaster NL, Ordnance Survey, Esri Japan, METI, Esri China (Hong Kong), © OpenStreetMap contributors, and the GIS User Community'),
  },
];
