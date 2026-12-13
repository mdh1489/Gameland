# About this app

This file describes this app's stack, structure, and conventions. **Keep it updated and short**: when the app gains a backend, new conventions, or significant structure, edit this file (and the README) in place so future sessions inherit that knowledge. This file is loaded into every session, so it describes the current state only. Never add dated or per-task entries, change logs, or test results, even if earlier ones exist. Put notable decisions in `docs/HISTORY.md` as one line each, and keep this file under about 200 lines.

## Stack

- Expo cross-platform app (iOS / Android / Web), TypeScript (strict), custom `index.js` entry registering `App.tsx` (no Expo Router)
- NativeWind (Tailwind for RN) for styling
- Yarn Berry (v4.x) — check `.yarnrc.yml` for the linker; with Plug'n'Play there is no traditional `node_modules`. Patching dependencies is a last resort; use `yarn patch`, never hand-edit.
- React Query available for server state when a backend is wired
- Path aliases are defined in `tsconfig.json` `paths` — use them instead of long relative imports.

## Theming

Keep colors and typography centralized in the app's existing theme setup (Tailwind config, theme files, or CSS variables) and use them through NativeWind classes — never hardcode per screen. When changing colors/typography, update the central definitions. Support both light and dark with readable contrast if the app supports both.

## Conventions

- **Reuse first:** use the app's existing component, icon, and styling libraries and patterns before adding new ones. Check `package.json` and existing components before introducing a dependency.
- **Icons:** use the app's existing icon approach. If icons need NativeWind classes, make sure they go through a wrapper or interop that applies them.
- **Navigation:** set an explicit human-friendly `title` for every screen header — never let route names like `(tabs)` or `products/[id]` appear in the UI. Keep `app/index.tsx` for redirects, not feature UI; use `_layout.tsx` files for stacks/tabs.
- **API routes:** server-only logic can live in Expo Router API routes (`+api.ts` files under `app/`). They require `web.output: "server"` in the app config and run in the preview; secrets they read use unprefixed environment variables, never `EXPO_PUBLIC_`.
- **Fonts:** load through the `expo-font` config plugin (declared in the app config) or `useFonts` in the root layout — follow whichever the app already uses.
- **Screens:** wrap in SafeAreaView (react-native-safe-area-context) and handle scrolling/gestures correctly. Keep bottom tab bars compact — pad content inside screens, not via `tabBarStyle`.
- **Components:** keep components small and focused, follow the app's existing folder structure, and reuse before creating.
- **Performance:** `FlatList`/`SectionList` for long lists — never `ScrollView` + `.map()` for large collections.

## Critical files

- `App.tsx` — authentication, session restoration, and hamburger dropdown navigation
- `tailwind.config.js` and `global.css` — NativeWind config and global styles
- `app.config.*` — Expo app config

## Draftbit starter structure (if present)

Apps created from the Draftbit starter ship with the pieces below. Follow them where they exist; don't add them to apps that don't have them.

- **Theming:** `theming/ThemeProvider.tsx` injects theme objects (colors + typography) as CSS variables via NativeWind's `vars()`; typography is flattened (`h1.fontSize` → `--h1-fontSize`). Theme shape in `theming/Theme.ts`, concrete themes in `theming/themes/light.ts` and `dark.ts`, mapped to classes (`text-foreground`, `bg-background`, `text-h1`, `border-border`, …) in `tailwind.config.js`. `lib/useColorScheme.tsx` syncs the system preference. Use `useTheme()` only for raw values; change colors/typography in the theme files.
- **Components:** React Native Reusables (shadcn-style, `@rn-primitives/*`) in `components/ui/`, layout pieces in `components/layout/`, `cn` helper in `lib/utils.ts`. Build higher-level components on these primitives. Without `components/ui/` and `@rn-primitives/*` in `package.json`, compose React Native primitives with NativeWind instead and don't pull `@rn-primitives/*` in unless asked.
- **Icons:** `lib/icons/LucideIcon` wraps Lucide so NativeWind classes apply — `<LucideIcon name="Home" className="h-6 w-6 text-foreground" />`. Don't import from `lucide-react-native` directly, and validate `name` against the wrapper's registry.
- **Portals:** web uses `WebPortalContext`, native uses `PortalHost` from `@rn-primitives/portal`, both set up in `app/_layout.tsx`; the `components/ui/` primitives rely on them.
- **Modals on web:** `react-native` `Modal` renders outside the `ThemeProvider` wrapper on web in apps created before the template fix, so theme classes (`bg-card`, `text-foreground`, `border-border`, …) resolve to nothing and the modal shows up transparent. Prefer the `components/ui/` dialog/sheet primitives or a route; if you use `Modal`, wrap its content in `<ThemeProvider key={theme.name} initialThemeName={theme.name} themes={[theme]}>` with `theme` from `useTheme()`.
- **Alias:** `~/*` maps to the project root, e.g. `import { useTheme } from '~/theming/ThemeProvider';`.

## Current state

<!-- Update this section as the app evolves: connected backend and how data flows,
     key screens and routes, state stores, env vars the app expects, known TODOs. -->

- Nearby app with Map, Alerts, Chats, Hunt History, Hunt Details, Local Laws, Report a Harvest, and Settings screens in `src/`. The FastAPI client uses `EXPO_PUBLIC_API_URL`. Hunt History opens a read-only Hunt Details screen by ID. Details reuse the hunt response’s waypoints and load the recorded GeoJSON route for the native map.
- Native MapLibre map and offline tiles are mobile-only; `src/MapScreen.web.tsx` explains the limitation in the browser. `src/mapStyles.ts` defines live Esri Streets, Satellite, and Topographic raster styles. A non-demo `EXPO_PUBLIC_MAP_STYLE_URL` adds a Custom option; only Custom permits downloads when `EXPO_PUBLIC_ALLOW_OFFLINE_MAPS=true` and the provider grants offline rights. Provider details are in `docs/MAP_TILES.md`.
- Native Game Land overview markers and four-region tracts are bundled. `src/gameLands.ts` groups tracts by normalized GIS name. The map switches from markers to boundaries at zoom 10, and its non-modal feature card offers a camera fit across the selected Game Land’s tracts. People, facilities, and GIS shapes share the same expandable map card.
- Six bundled Game Land trail and road overlays appear on the native map from zoom 11 and are available offline. Tap a segment to see its available GIS attributes in the map card.
- The native Map Settings sheet saves device-local visibility for Game Land categories, facilities, roads and trails, and the bundled state boundary overlay through the existing SQLite settings.
- Map marker color and proximity circle visibility are device-local appearance preferences. The native map draws the circle below GIS layers from its current GPS fix and the existing alert radius. With sharing enabled and permission already granted, GPS continues locally offline.
- Native caching uses SQLite and tokens use SecureStore. Web uses tab-scoped sessionStorage via `src/db.web.ts` and `src/session.web.ts`; notifications are mobile-only.
- Draftbit themes are inline literals in `src/theming/themes/light.ts` and `dark.ts`, typed by `src/theming/Theme.ts`. `App.tsx` wraps the app in `ThemeProvider`, which follows system/Builder appearance until Settings saves a device override (SQLite on native; localStorage on web) and injects NativeWind variables. `src/theme.ts` exposes `useAppTheme()` for the existing screen styles; Tailwind maps the same tokens to utility classes.

- The sign-in header uses `components/LogoHeader.tsx` with a bundled sample image at `assets/images/header-sample.jpg`. Replace the image in code for app branding; there is no user upload control.
- The signed-in header uses black deer artwork in light mode and bundled white deer artwork on black in dark mode. The shared Start Hunt and End Hunt button uses the authenticated hunt API, restores the active Hunt ID from the server with a device-local fallback, and updates the location sharing preference. Starting requires a location; live GPS sharing remains native-only while the map is open.

- `src/HuntingFormScreen.tsx` shares Local Laws and Report a Harvest. State autofill uses native reverse geocoding or a local browser lookup against bundled Census boundaries, with a manual picker on both. Go opens eRegulations for the selected state or Go Outdoors North Carolina for NC harvests.
