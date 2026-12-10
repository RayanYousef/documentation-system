// The platform config for a site served by the docs server (services/server), on this machine or a test server.
// Same site as platform.config.js, with three differences:
//   - the site lives at the server's root,
//   - editors sign in with the server (email and password, or Google when the server offers it),
//   - pages and comments are read and saved through the server, which commits and rebuilds the site.
// Build with: PLATFORM_CONFIG=platform.server.config.js npm run site:build (the server's site-builder does it).
import base from './platform.config.js';

/** @type {import('@platform/contracts').PlatformConfig} */
const platformServerConfig = {
  ...base,
  // Where people open the docs. Change it to the test server's address when it moves there.
  siteUrl: process.env.PLATFORM_SITE_URL ?? 'http://localhost:4000',
  baseUrl: '/',
  // '' : the server that serves this site also answers its sign-in and content calls.
  auth: { provider: 'server', url: '' },
  content: { backend: 'http', url: '/api/content' },
};

export default platformServerConfig;
