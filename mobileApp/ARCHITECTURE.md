# Gameland mobile architecture

## Request path

Android/iPhone (React Native / Expo) → HTTPS → Render FastAPI web service →
Render PostgreSQL/PostGIS. No direct device-to-database connection.

Device SQLite stores per-user settings, local searches, message cache and
metadata for MapLibre offline packs. MapLibre manages its actual map tiles.
JWT is stored using Expo SecureStore, not plain SQLite.

## Mobile / FastAPI contract

- GET /health — connection test, including API/database reachability.
- POST /auth/register and /auth/login — obtain bearer token.
- GET /me and PATCH /me/settings — profile, opt-in sharing and alert threshold.
- PUT /me/location and DELETE /me/location — publish or remove own GPS.
- GET /users/nearby?radius_m=2000 — other opted-in users near own published GPS.
- GET /alerts — proximity encounter alerts (separate from map visibility).
- POST /chats/request, GET /chats, and chat decision/message endpoints — messaging.
- POST/DELETE /devices/push-token — optional push registration.

## Safety and privacy

Location sharing is OFF by default. App requests foreground location permission
only when the map is used. Backend authorization remains authoritative.
Never embed database passwords, JWT signing secrets, or Render internal URLs
in the app. Protect all user location data; enable blocking and reporting.

The mobile app does not run the server's 200-ft proximity logic: PostGIS does.
The 200-ft radius is an encounter alert threshold, not the map visibility area.
