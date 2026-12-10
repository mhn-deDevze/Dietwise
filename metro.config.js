// Learn more https://docs.expo.io/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Fix for web bundling - disable Hermes transform for web
config.transformer = {
  ...config.transformer,
  unstable_transformProfile: 'default',
};

module.exports = config;
