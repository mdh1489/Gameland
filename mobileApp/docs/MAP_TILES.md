# Map tiles

The native map uses these online raster services (256 px, XYZ with Esri's z/y/x URL order):

- Streets: https://services.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer
- Satellite: https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer
- Topographic: https://services.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer

Tiles use each service's /tile/{z}/{y}/{x} endpoint. Source metadata, copyright, and spatial coverage are available at each service URL with ?f=pjson. Full source credits are embedded in src/mapStyles.ts and exposed through MapLibre's attribution control. Map data and imagery remain the providers' property; use is subject to [Esri's terms](https://www.esri.com/en-us/legal/terms/full-master-agreement). These are live third-party services, not bundled demo images. Detail and imagery dates vary by location. Built-in source zoom is capped at 19; the camera can overzoom to 20 without requesting nonexistent higher-level tiles.

No bulk/offline download is enabled for the built-in services. A custom licensed MapLibre style can be configured with EXPO_PUBLIC_MAP_STYLE_URL; EXPO_PUBLIC_ALLOW_OFFLINE_MAPS=true enables pack creation only for that Custom option. Existing offline packs remain listed. Old demotiles.maplibre.org URLs use Streets instead.

The map requests tiles directly through the native MapLibre renderer, rather than through the JSON backend client. Provider changes belong in src/mapStyles.ts.
