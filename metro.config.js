const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Enable loading WebAssembly files for expo-sqlite web support
config.resolver.assetExts.push('wasm');

module.exports = config;