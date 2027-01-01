import { version } from '$app/env';
import { assets, immutable, prerendered } from '$app/manifest';
import { resolve } from '$app/paths';
import { self } from '$app/service-worker';

// Every new version gets a new cache
const APP_PREFIX = 'mummenschanz';
const CACHE = `${APP_PREFIX}-cache-${version}`;
const PROTECTED_CACHES: Set<string> = new Set();

const ADDITIONAL_ASSETS = ['_app/env.js']; // env.js is not included for some reason
const FALLBACK_PAGE = '404'; // fallback-page to serve on unknown requests

// All assets, with duplicates removed
// append version for cache-busting, so a serviceworker update will never pick up old files
const ASSETS = [
	...new Set(
		immutable
			.concat(prerendered, assets)
			.map((e) => e.path)
			.concat(ADDITIONAL_ASSETS, FALLBACK_PAGE)
			.map((path) => resolve(path as any) + `?v=${version}`),
	),
];

function log(tag: string, message: string) {
	console.log(`[ServiceWorker] [${tag}] ${message}`);
}

self.addEventListener('install', (event) => {
	// Create a new cache and add all files to it
	async function addFilesToCache() {
		log(
			'install',
			`Opening cache "${CACHE}" and adding ${ASSETS.length} assets.`,
		);

		const cache = await caches.open(CACHE);
		await cache.addAll(ASSETS);

		log('install', `All assets added.`);
	}

	event.waitUntil(addFilesToCache());
});

self.addEventListener('activate', (event) => {
	// Remove previous cached data from disk (except protected caches)
	async function deleteOldCaches() {
		const cacheKeys = await caches.keys();

		await Promise.all(
			cacheKeys.map(async (key) => {
				if (
					key !== CACHE && // Don't delete active cache
					!PROTECTED_CACHES.has(key) && // Don't delete protected caches
					key.startsWith(APP_PREFIX) // Only delete caches for this application
				) {
					log('activate', `Removing old cache "${key}".`);
					await caches.delete(key);
				}
			}),
		);

		log('install', `Deleted old caches.`);
	}

	event.waitUntil(deleteOldCaches());
});

self.addEventListener('fetch', (event) => {
	log(
		'fetch',
		`Mode: ${event.request.mode}, Method: ${event.request.method}, URL: ${event.request.url}`,
	);

	// ignore POST requests etc
	if (event.request.method !== 'GET') return;

	async function respond() {
		const cache = await caches.open(CACHE);

		const response = await cache.match(event.request, { ignoreSearch: true });
		if (response) {
			return response;
		}

		// try to return the index for navigation-requests (single page app)
		if (event.request.mode === 'navigate') {
			const response = await cache.match(FALLBACK_PAGE, { ignoreSearch: true });

			if (response) {
				return response;
			}
		}

		log('fetch', `Uncached request for ${event.request.url}`);

		// for everything else, try the network.
		// don't cache this
		return fetch(event.request);
	}

	event.respondWith(respond());
});
