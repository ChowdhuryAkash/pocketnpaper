/* eslint-env serviceworker */
/* eslint-disable no-restricted-globals */

import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';

const IMAGE_CACHE_NAME = 'pocket-n-paper-images-v1';
const PUBLIC_ASSETS = [
  { url: '/pnp.png', revision: 'bb5539df' },
  { url: '/my_pro_photo.png', revision: '068b4ed3' },
  { url: '/logo192.png', revision: 'c7d187c8' },
  { url: '/logo512.png', revision: 'd38fcce4' },
  { url: '/favicon.ico', revision: '3d10f7da' },
  { url: '/favicon.svg', revision: '79303957' },
  { url: '/manifest.json', revision: 'e08de3ca' },
];

precacheAndRoute([...self.__WB_MANIFEST, ...PUBLIC_ASSETS]);
cleanupOutdatedCaches();
clientsClaim();

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((cacheNames) => Promise.all(
    cacheNames
      .filter((name) => name.startsWith('pocket-n-paper-') && name !== IMAGE_CACHE_NAME)
      .map((name) => caches.delete(name))
  )));
});

registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html')));

registerRoute(
  ({ request, url }) => request.destination === 'image' && url.origin === self.location.origin,
  new CacheFirst({
    cacheName: IMAGE_CACHE_NAME,
    plugins: [new ExpirationPlugin({ maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 365 })],
  })
);
