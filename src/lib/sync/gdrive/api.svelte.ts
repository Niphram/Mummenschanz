import { nanoid } from 'nanoid';
import * as v from 'valibot';

import {
	GOOGLE_OAUTH_CLIENT_ID,
	GOOGLE_OAUTH_CLIENT_SECRET,
} from '$app/env/public';

import { SERIALIZE_SYMBOL } from '#lib/serde/interfaces.ts';
import type { SerdeProxy } from '#lib/serde/proxy.ts';
import type { Settings } from '#lib/state/settings.svelte.ts';
import type { BaseCharacter } from '#lib/systems/character.ts';
import { Ok, type Result } from '#lib/utils/result.ts';

import { OAuthClient } from './oauth-client.svelte';
import { FileListSchema, FileSchema } from './schemas';

export class GDriveApi {
	public constructor(
		private readonly fetch: typeof window.fetch,
		private readonly settings: SerdeProxy<Settings>,
	) {
		this.oauthClient = new OAuthClient(this.fetch);
	}

	get configured() {
		return !!(GOOGLE_OAUTH_CLIENT_ID && GOOGLE_OAUTH_CLIENT_SECRET);
	}

	get enabled() {
		return this.settings.gdriveEnabled;
	}

	get authenticated() {
		return this.oauthClient.state === 'AUTHENTICATED';
	}

	get state() {
		return this.oauthClient.state;
	}

	private oauthClient: OAuthClient;

	async init(): Promise<this> {
		if (
			this.settings.gdriveEnabled &&
			this.settings.gdriveRefreshToken &&
			this.configured
		) {
			const result = await this.oauthClient.refresh(
				this.settings.gdriveRefreshToken,
			);

			if (!result.ok) {
				console.error(result.error);
				this.settings.gdriveRefreshToken = undefined;
			}
		}

		return this;
	}

	clearSession() {
		this.settings.gdriveRefreshToken = undefined;
		void this.oauthClient.logout();
	}

	async login() {
		await this.oauthClient.login();
	}

	async exchangeCode(code: string): Promise<Result<void, string>> {
		const result = await this.oauthClient.exchangeCode(code);

		// Always set refresh token (will also remove the token on errors)
		this.settings.gdriveRefreshToken = result.value;

		if (!result.ok) {
			return result;
		}

		return Ok();
	}

	async listCharacters() {
		// List all characters in gdrive
		const searchParams = new URLSearchParams({
			corpora: 'user',
			orderBy: 'modifiedTime',
			spaces: 'appDataFolder',
			trashed: 'false',
			fields:
				'incompleteSearch,kind,files(kind,id,name,mimeType,headRevisionId,modifiedTime)',
		});

		const response = await this.fetch(
			`https://www.googleapis.com/drive/v3/files?${searchParams}`,
			{
				headers: {
					Authorization: this.oauthClient.authorizationHeader,
				},
			},
		);

		if (!response.ok) {
			// TODO
			return;
		}

		const parsed = v.safeParse(FileListSchema, await response.json());

		console.log(parsed);
	}

	async upsertCharacter(char: BaseCharacter) {
		const content = JSON.stringify(char[SERIALIZE_SYMBOL]());

		if (char.sync.gdriveId.value) {
			// Update
			console.log('NOT IMPLEMENTED');
		} else {
			// Create
			const searchParams = new URLSearchParams({
				uploadType: 'multipart',
				fields: 'kind,id,name,mimeType,headRevisionId,modifiedTime',
			});

			const metadata = {
				name: `${char.name.value}.json`,
				mimeType: 'application/json',
				parents: ['appDataFolder'],
			};

			const boundary = nanoid(64);
			const body = new Blob([
				`--${boundary}\r\n`,
				'Content-Type: application/json; charset=UTF-8\r\n\r\n',
				JSON.stringify(metadata),
				`\r\n--${boundary}\r\n`,
				'Content-Type: application/json\r\n\r\n',
				content,
				`\r\n--${boundary}--`,
			]);

			const response = await this.fetch(
				`https://www.googleapis.com/upload/drive/v3/files?${searchParams}`,
				{
					method: 'POST',
					headers: {
						Authorization: this.oauthClient.authorizationHeader,
						'Content-Type': `multipart/related; boundary=${boundary}`,
					},
					body,
				},
			);

			if (!response.ok) {
				console.error('???');
				return;
			}

			const parsed = v.safeParse(FileSchema, await response.json());

			console.log(parsed);
		}
	}
}
