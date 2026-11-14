# Gameland Android/iOS mobile application — APK build-ready source

**Do not change your deployed FastAPI service or PostgreSQL.**
Extract this ZIP **inside the root of your existing `Gameland` GitHub repository** so that
`Gameland/mobile/package.json` and `Gameland/backend` are siblings.

Read [`mobile/ANDROID_APK_GUIDE.md`](mobile/ANDROID_APK_GUIDE.md) before building.
It contains copyable PowerShell commands and the explicit Render API environment setup.

The ZIP provides source code and an `eas.json` APK profile, **not a precompiled APK**.
An Expo account and cloud build are required to compile/sign the installable APK.

Verified in this environment: JSON and Python syntax; TypeScript syntax/transpilation;
SQLite table creation using the same SQL as the app; static FastAPI endpoint mapping.
Not verified here: npm dependency installation, full TypeScript typechecking, native
Android/iOS compilation, Render connectivity, device GPS, offline map provider.

## Files you need to know

- `mobile/App.tsx` — login, account, global foreground alert polling, connection test.
- `mobile/src/api.ts` — API requests to your hosted FastAPI endpoints.
- `mobile/src/MapScreen.tsx` — GPS, MapLibre map, nearby users and offline pack UI.
- `mobile/src/SettingsScreen.tsx` — location sharing and 200-ft alert setting.
- `mobile/src/ChatsScreen.tsx` — chat requests and conversations.
- `mobile/src/db.ts` — device SQLite schema and persistence.
- `mobile/eas.json` — `preview` profile creates an installable `.apk`.
- `mobile/ARCHITECTURE.md` — client/backend architecture and scope.
- `docs/on_device_erd.png` — SQLite ERD reference from the original starter.

## Privacy

Share-location defaults to OFF. For this build, other users' precise cached positions
are intentionally not displayed offline, and the live map only shows sharing accounts.

## Offline maps

The demo map style is usable only for development/testing online. Licensed tile
services and confirmed offline-downloading rights are required to enable downloads.
Do not enable offline packs on the public MapLibre demo style.
