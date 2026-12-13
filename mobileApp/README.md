# Gameland Nearby

Expo app with a custom `index.js` entry, authentication and hamburger dropdown navigation in `App.tsx`, and Map, Alerts, Chats, Hunt History, Local Laws, Report a Harvest, and Settings screens under `src/`. Selecting a destination closes the menu.

Draftbit-editable light and dark themes live in `src/theming/themes/`, with their shape in `src/theming/Theme.ts`. The root `ThemeProvider` follows system/Builder appearance until a theme is selected in Settings, then restores that device preference (native SQLite; web localStorage), supplying NativeWind variables and the shared screen styles through `useAppTheme()` in `src/theme.ts`. Edit colors and typography in the theme files, including the custom orange/green sign-in tokens. 

The existing FastAPI client requires `EXPO_PUBLIC_API_URL`, the public HTTPS backend address. Without it, the sign-in screen opens but authentication and backend requests cannot work.

**Hunt History** reads the signed-in user’s records from `GET /hunts`, sorted newest first. Pull to refresh on mobile or use the Refresh button. Selecting a card opens **Hunt Details** with the hunt’s read-only summary and the waypoints included by `GET /hunts/{id}`. The native map fits the GeoJSON route from `GET /hunts/{id}/route` and the saved locations. On web, the summary and waypoint information remain available.

Native builds use MapLibre, SQLite caching, SecureStore tokens, and Expo notifications. The web preview uses tab-scoped sessionStorage for sessions and caches, displays a mobile-only notice for the native map, and skips native notifications.

The native map offers live Esri Streets, Satellite, and Topographic raster tiles, with pinch/rotate gestures and a My location button. The map retains its camera when changing styles. An optional non-demo `EXPO_PUBLIC_MAP_STYLE_URL` adds a Custom style; legacy MapLibre demo URLs use Streets instead. Built-in styles require internet access. Offline downloads are enabled only for a Custom provider with offline rights and `EXPO_PUBLIC_ALLOW_OFFLINE_MAPS=true`. Tile endpoints and attribution are documented in `docs/MAP_TILES.md`.

**Map Settings** on the native map saves device-local visibility for Game Lands and zones, facilities, and the bundled U.S. state boundary overlay. With Game Land boundaries enabled, facilities follow their usual zoom thresholds. Turning boundaries off shows enabled facilities statewide, grouped into tappable counted clusters through zoom 10. Game Land markers and names appear below zoom 10, with individual Piedmont, Coastal, Mountain, and National Forest boundaries at zoom 10 and above. **View Boundaries** fits all mapped tracts with the same Game Land name and reveals those tracts at overview zoom when needed. Tap a person, facility, or GIS feature to open an expandable card inside the map. Tapping another feature replaces the card. Overview text labels depend on the map style’s glyphs.

The **Roads & Trails** section lets you show or hide each of the six bundled route overlays independently using the map’s layer colors. Changes apply immediately and are saved on the device. Enabled routes appear from zoom 11 and are available offline. Tap a segment to see its available attributes, such as route name, type, and mileage, in the map details card. Basemap availability depends on the selected tile provider.

**Settings → Appearance** controls the color of the user's avatar marker and the visibility of its proximity circle. These device preferences use SQLite on native and localStorage on web. The native map draws the circle below GIS overlays, using the current GPS fix and the existing alert distance. When sharing is enabled and location permission is already granted, local GPS and the circle work offline without publishing a location.

Use Draftbit Publishing → Testing Builds for installable test builds (Pro plan or higher).

The mobile launcher displays Gameland+ and uses the bundled deer-and-wordmark artwork in `assets/images/`, including a padded adaptive icon for Android. The app icon and label are configured in `app.config.js`.

The sign-in header renders a bundled sample image via `components/LogoHeader.tsx`. Replace `assets/images/header-sample.jpg` or change its source in that component to set the app logo. No upload control is shown to users.

The signed-in header uses black deer artwork in light mode and bundled white deer artwork on a black header in dark mode. **Start Hunt** and **End Hunt** use the signed-in hunt API and restore the active hunt when the app reopens. Successful starts and ends also update the location sharing preference used by Settings. Starting a hunt requires an initial location on mobile or web. Live GPS sharing remains mobile-only while the map is open.

Local Laws and Report a Harvest share `src/HuntingFormScreen.tsx` and the state/calendar pickers in `components/FormPickers.tsx`. Both forms prefill the state when location access is available. Native uses reverse geocoding and web checks browser coordinates locally against bundled [U.S. Census Bureau state boundaries](https://www2.census.gov/geo/tiger/GENZ2025/kml/cb_2025_us_state_5m.zip) (2025, 1:5,000,000, converted from KML to JSON with U.S. states and D.C. only). Users can always choose a state manually. Local Laws opens the selected state’s eRegulations URL. Report a Harvest opens Go Outdoors North Carolina for NC and shows a coming-soon message when Go is pressed for other states.
