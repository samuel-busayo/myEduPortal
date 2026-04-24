const { join } = require('path');

/** @type {import("puppeteer").Configuration} */
module.exports = {
  // On Render, Chrome is installed to /opt/render/.cache/puppeteer during build.
  // This config tells Puppeteer where to find it at runtime.
  cacheDirectory: process.env.PUPPETEER_CACHE_DIR || join(__dirname, '.cache', 'puppeteer'),
};
