const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

/** @type {import('expo/metro-config').MetroConfig} */
// eslint-disable-next-line no-undef
const config = getDefaultConfig(__dirname);

config.cacheStores = ({ FileStore }) => [
new FileStore({
  root: '.metro-cache',
}),
];

config.cacheVersion = '1';

// NativeWind's virtual CSS updates use a change event Metro no longer accepts.
module.exports = withNativeWind(config, { input: './global.css', forceWriteFileSystem: true });
