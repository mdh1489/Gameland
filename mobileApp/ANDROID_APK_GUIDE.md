# Gameland: build and install the Android APK

These instructions assume your **FastAPI /health and /docs already work on Render**.
No database credentials, JWT secrets or PostgreSQL URLs go into the mobile project.

## Step 1 — Put the mobile folder in GitHub

Copy this `mobile` folder to the root of your existing `Gameland` repository.
It belongs next to `backend`, not inside it. Existing Render API deployments can
continue to use `backend` as their Root Directory.

## Step 2 — Prepare Windows

Install [Node.js LTS](https://nodejs.org/) if `node -v` and `npm -v` are not recognized.
Open PowerShell **in the `mobile` folder**, then run:

```powershell
npm install
npx expo install --fix
npm run check
```

If a command fails, resolve that failure before moving to the next step.
Do not paste any secrets into an issue or chat.

## Step 3 — Link the app to your Expo account

Create an account at https://expo.dev/ if needed.

```powershell
npm install -g eas-cli
eas login
eas init
```

`eas init` writes an Expo project ID into `app.json`; keep this change.
You don't need to run `eas build:configure`: this folder **already includes**
`eas.json` with an installable `preview` APK profile.

## Step 4 — Configure the exact Render API URL

Find your URL under Render > Gameland Web Service > Overview. It must be a
**public HTTPS Web Service URL**, e.g. `https://your-service.onrender.com`.
Do not use the private/internal Postgres URL, and do not include `/docs` or `/health`.

```powershell
eas env:set --name EXPO_PUBLIC_API_URL --value https://YOUR-ACTUAL-SERVICE.onrender.com --environment preview --visibility plaintext
eas env:list --environment preview
```

Before building, confirm the URL is correct by visiting
`https://YOUR-ACTUAL-SERVICE.onrender.com/health` from a browser.
Expected response: `{"status":"ok"}`.

**Optional map style (online demo only):** the app defaults to MapLibre's demo
style for development. Never enable offline downloads with that demo host.
To use licensed map styles, set EXPO_PUBLIC_MAP_STYLE_URL in the same Expo
`preview` environment and verify the tile provider permits offline access.

## Step 5 — Build installable Android APK (cloud build)

```powershell
eas build --platform android --profile preview
```

If prompted to generate Android signing credentials, choose the managed option.
When the build completes, open the **Expo build URL on your Android phone**,
download the `.apk` and approve the Android installation prompt.
This profile produces an APK, not an AAB. No Android Studio is necessary
for this cloud build.

### Confirm it connects

1. Open the installed **Gameland** app.
2. Tap **Test backend connection** on the sign-in screen.
3. Expect **Connected to FastAPI**.
4. Register a test account or sign in to one from Swagger.
5. Open Settings and enable **Share my GPS location**.
6. Open Map, grant **while using the app** location permission and tap **Locate me**.
7. Test two real accounts on separate phones to verify map markers, alerts and chat.

## iPhone

Same source code. To build an iOS app for a physical iPhone requires Apple
signing/provisioning, typically an Apple Developer account. iPhone uses an
`.ipa`, **not** an APK. Use an EAS iOS internal distribution build when ready:

```powershell
eas build --platform ios --profile ios-preview
```

Follow EAS instructions to register the test device and configure certificates.

## Scope / limits

- User location uploads occur only while the Map screen is open and GPS is enabled.
- Proximity checks and chats use the existing FastAPI service; no backend migration required.
- No background tracking, no guaranteed OS push delivery, and no real offline map downloads
  until a licensed tile provider is configured and tested.
- Offline maps are separate from SQLite; SQLite caches app data and search history.
- The app intentionally hides other users' previous coordinates when disconnected.
- Use a few test users rather than deploying to the public immediately.
- If the API's live implementation differs from the starter endpoint contracts, API
  responses may require changes on the mobile side.
