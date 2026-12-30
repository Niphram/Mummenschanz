import type { LayoutLoad } from './$types';

import { browser } from '$app/env';

import { loadSettings } from '#lib/state/settings.svelte.ts';
import { loadGDrive } from '#lib/sync/gdrive/index.ts';

export const prerender = true;

export const load: LayoutLoad = async ({ fetch }) => {
	if (browser) {
		const settings = await loadSettings();
		const gdrive = await loadGDrive(fetch, settings);

		return {
			settings,
			gdrive,
		};
	} else {
		return {
			settings: {} as unknown as Awaited<ReturnType<typeof loadSettings>>,
			gdrive: {} as unknown as Awaited<ReturnType<typeof loadGDrive>>,
		};
	}
};
