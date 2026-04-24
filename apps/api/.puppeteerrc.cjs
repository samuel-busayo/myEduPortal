const { join } = require('path');

/** @type {import("puppeteer").Configuration} */
module.exports = {
  // On Render, Chrome is installed to /opt/render/.cache/puppeteer during build.
  // This tells Puppeteer at runtime where to find it.
  cacheDirectory: process.env.PUPPETEER_CACHE_DIR || join(__dirname, '.cache', 'puppeteer'),
};
