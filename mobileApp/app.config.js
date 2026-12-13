module.exports = {
  android: {
    package: "com.gameland.nearby",
    adaptiveIcon: {
      foregroundImage: "./assets/images/gameland-adaptive-foreground.png",
      backgroundColor: "#000000"
    },
    permissions: [
    "ACCESS_COARSE_LOCATION",
    "ACCESS_FINE_LOCATION",
    "POST_NOTIFICATIONS",
    "android.permission.ACCESS_COARSE_LOCATION",
    "android.permission.ACCESS_FINE_LOCATION"],


    versionCode: 1
  },
  extra: { eas: { projectId: "441a3bb8-258c-445c-9c0c-f8b066ccd332" } },
  ios: {
    supportsTablet: true,
    bundleIdentifier: "com.gameland.nearby",
    infoPlist: {
      NSLocationWhenInUseUsageDescription:
      "Shows your own position and, only when you opt in, helps you see other participating users nearby."
    },
    buildNumber: "1"
  },
  name: "Gameland+",
  icon: "./assets/images/gameland-app-icon.png",
  newArchEnabled: true,
  orientation: "portrait",
  owner: "mike.h",
  plugins: [
  "@maplibre/maplibre-react-native",
  [
  "expo-location",
  {
    locationWhenInUsePermission:
    "Show your position on the map and share only if enabled in settings."
  }],


  "expo-secure-store",
  "expo-notifications",

  [
  "expo-router",
  {


  }]],





  scheme: "gameland",
  slug: "gameland-mobile",
  version: "1.0.0",
  platforms: ["ios", "android", "web"],
  web: { bundler: "metro", output: "single" }
};

// This app registers App.tsx through index.js. Draftbit can insert a Router
// plugin entry when opening the project, even though the app has no Router.
module.exports.plugins = module.exports.plugins.filter((plugin) => {
  const name = Array.isArray(plugin) ? plugin[0] : plugin;
  return name !== "expo-router";
});
