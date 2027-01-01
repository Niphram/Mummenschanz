<script lang="ts">
	import { nanoid } from 'nanoid';
	import type { ComponentProps, Snippet } from 'svelte';

	import { IDBStorage } from '#lib/storage/index.ts';
	import { useGDrive, type FileType } from '#lib/sync/gdrive/index.ts';
	import { SYSTEMS_MAP } from '#lib/systems/index.ts';
	import type { Result } from '#lib/utils/result.ts';

	import Button from '#lib/atoms/button.svelte';

	type Props = {
		onDone?: () => Promise<void> | void;
	};

	const { onDone }: Props = $props();

	const db = IDBStorage.init();
	const gdrive = useGDrive();

	let inProgress = $state(false);

	// This will be shown in the dialog
	type SnippetParamsTuple<P> = [Snippet<[P]>, P];
	let infoSnippet: SnippetParamsTuple<any>[] = $state([
		makeMessage(
			'This will compare your locally saved characters with the ones in your Google Drive.',
			'When characters were updated on different devices at the same time, you will be asked which version to keep.',
		),
		makeAction('Start Sync', 'primary', process),
	]);

	function setInfo(...snippets: SnippetParamsTuple<any>[]) {
		infoSnippet = snippets;
	}

	type ButtonActionProps = Exclude<
		ComponentProps<typeof Button>,
		'children'
	> & { label: string };

	function makeMessage(...messages: string[]): SnippetParamsTuple<string[]> {
		return [message, messages];
	}

	function makeAction(
		label: string,
		color: ButtonActionProps['color'],
		onclick: () => void,
		disabled = false,
	): SnippetParamsTuple<ButtonActionProps> {
		return [
			buttonAction,
			{
				class: 'w-full',
				label,
				color,
				onclick,
				disabled,
			},
		];
	}

	type Progress =
		| {
				current: number;
				total: number;
		  }
		| undefined;

	async function loadChar(id: string) {
		const char = await db.getCharacterById(id);
		if (!char) throw new Error(`Character with ID "${id}" not found!`);
		return char;
	}

	async function upsertChar(id: string) {
		const localChar = await loadChar(id);
		const result = await gdrive.upsertCharacter(localChar);

		if (!result.ok) throw result.error;

		localChar.sync.gdriveDirty.value = false;
		localChar.sync.gdriveId.value = result.value.id;
		localChar.sync.gdriveRevision.value = result.value.headRevisionId;

		await db.saveCharacter(localChar);
	}

	async function downloadChar(
		gdriveMeta: FileType,
		localId: string | undefined,
	) {
		const result = (await gdrive.getCharacter(gdriveMeta.id)) as Result<
			{ system: string },
			string
		>;

		if (!result.ok) {
			throw result.error;
		}

		if (result.value.system in SYSTEMS_MAP) {
			const newChar = SYSTEMS_MAP[
				result.value.system as keyof typeof SYSTEMS_MAP
			].upgradeCharacterAndDeserialize(result.value);

			newChar.id.value = localId ?? nanoid(); // Overwrite existing character or choose a new ID
			newChar.sync.gdriveDirty.value = false;
			newChar.sync.gdriveId.value = gdriveMeta.id;
			newChar.sync.gdriveRevision.value = gdriveMeta.headRevisionId;
			newChar.updatedAt.value = gdriveMeta.modifiedTime;

			await db.saveCharacter(newChar);
		} else {
			throw new Error('Unknown character system!');
		}
	}

	async function sync() {
		let status: Progress = undefined;

		function withProgress<P>(...snippets: SnippetParamsTuple<any>[]) {
			infoSnippet = [[progress, status], ...snippets];
		}

		withProgress(makeMessage('Loading characters from Google Drive...'));

		const gdriveCharacters = await gdrive.listCharacters();

		if (!gdriveCharacters.ok) {
			throw new Error(gdriveCharacters.error);
		}

		const gdriveCharactersMap = new Map(
			gdriveCharacters.value.map((c) => [c.id, c]),
		);

		function getAndDeleteDriveChar(id: string | undefined) {
			if (!id) {
				return undefined;
			} else {
				const char = gdriveCharactersMap.get(id);
				gdriveCharactersMap.delete(id);
				return char;
			}
		}

		const localCharacters = await db.getCharactersMetadata();

		const queue: (() => Promise<void>)[] = [];

		for (const charMeta of localCharacters) {
			// if the local version has changes compared to the remote (also true if no remote version exists)
			const dirty = charMeta.gdriveSync?.dirty;

			// if this character should be in drive
			const hasRemote = !!charMeta.gdriveSync;

			// the remote character or undefined
			const gdriveChar = getAndDeleteDriveChar(charMeta.gdriveSync?.id);

			// if the local version and remote have matching revisions (also true if no remote version exists)
			const revisionMatches =
				charMeta.gdriveSync?.revision === gdriveChar?.headRevisionId;

			if ((dirty && revisionMatches) || !hasRemote) {
				// Upload
				queue.push(async () => {
					withProgress(
						makeMessage(`Uploading "${charMeta.name}" to Google Drive...`),
					);

					await upsertChar(charMeta.id);
				});
			} else if (hasRemote && !gdriveChar) {
				// Confirm delete
				queue.push(async () => {
					const { promise, resolve } = Promise.withResolvers<void>();

					function showDeleteDialog(actionsDisabled = false) {
						withProgress(
							makeMessage(
								`Character "${charMeta.name}" no longer exists on your Google Drive.`,
								'Do you want to delete the version on this device too?',
							),
							makeAction(
								'Delete',
								'warning',
								() => {
									showDeleteDialog(true);
									void db.deleteCharacter(charMeta.id).finally(resolve);
								},
								actionsDisabled,
							),
							makeAction(
								'Create copy',
								'secondary',
								() => {
									showDeleteDialog(true);
									db.duplicateCharacterById(charMeta.id)
										.finally(() => db.deleteCharacter(charMeta.id))
										.finally(resolve);
								},
								actionsDisabled,
							),
						);
					}

					showDeleteDialog();

					await promise;
				});
			} else if (!dirty && gdriveChar && !revisionMatches) {
				// Download
				queue.push(async () => {
					withProgress(
						makeMessage(`Downloading "${charMeta.name}" from Google Drive...`),
					);

					await downloadChar(gdriveChar, charMeta.id); // Overwrite local character
				});
			} else if (dirty && gdriveChar && !revisionMatches) {
				// Resolve conflict
				queue.push(async () => {
					const { promise, resolve } = Promise.withResolvers<void>();
					const gdriveCharMeta = gdriveChar;

					function showConflictDialog(actionsDisabled = false) {
						withProgress(
							makeMessage(
								`Character "${charMeta.name}" was edited on different devices`,
								`This device: ${charMeta.updated_at.toLocaleString()}`,
								`Google Drive: ${gdriveChar?.modifiedTime.toLocaleString()}`,
								'Which version to keep?',
							),
							makeAction(
								'This Device',
								'primary',
								() => {
									showConflictDialog(true);
									void upsertChar(charMeta.id).finally(resolve);
								},
								actionsDisabled,
							),
							makeAction(
								'Google Drive',
								'primary',
								() => {
									showConflictDialog(true);
									void downloadChar(gdriveCharMeta, charMeta.id).finally(
										resolve,
									);
								},
								actionsDisabled,
							),
							makeAction('Skip for now', 'secondary', resolve, actionsDisabled),
						);
					}
					showConflictDialog();

					await promise;
				});
			} else {
				// Nothing to do
				queue.push(async () => {
					withProgress(
						makeMessage(
							`Character "${charMeta.name}" does not need to be synced.`,
						),
					);
				});
			}
		}

		for (const remaining of gdriveCharactersMap.values()) {
			// Download remote characters that do not exist locally
			queue.push(async () => {
				withProgress(
					makeMessage(`Downloading "${remaining.name}" from drive...`),
				);

				await downloadChar(remaining, undefined); // Create new local character
			});
		}

		status = { current: 0, total: queue.length };
		for (let i = 0; i < queue.length; i++) {
			status.current = i;

			// oxlint-disable-next-line no-await-in-loop
			await queue[i]();
		}
		status.current = queue.length;
	}

	async function process() {
		inProgress = true;

		await sync()
			.finally(() => onDone?.())
			.finally(() => {
				inProgress = false;
				setInfo(makeMessage('Sync finished!'), [closeButton, undefined]);
			})
			.catch((err) => {
				setInfo(
					makeMessage(
						'Sync finished, but some error occured while processing:',
						String(err),
						'If this keeps happening, shoot me a message!',
					),
					[closeButton, undefined],
				);
			});
	}
</script>

{#snippet progress(status: Progress)}
	<progress
		class="progress w-full"
		value={status?.current}
		max={status?.total}
	></progress>
{/snippet}

{#snippet message(messages: string[])}
	{#each messages as message, i (i)}
		<p>{message}</p>
	{/each}
{/snippet}

{#snippet buttonAction({ label, ...props }: ButtonActionProps)}
	<Button {...props}>{label}</Button>
{/snippet}

{#snippet closeButton()}
	<form method="dialog">
		<button class="btn btn-primary">Close</button>
	</form>
{/snippet}

<div class="modal-box">
	<div class="modal-backdrop">
		<div class="flex flex-col gap-4 text-base-content">
			<h3 class="text-lg font-bold">Google Drive Sync</h3>

			{#each infoSnippet as [snippet, props]}
				{@render snippet(props)}
			{/each}
		</div>
	</div>
</div>

{#if !inProgress}
	<form method="dialog" class="modal-backdrop">
		<button>close</button>
	</form>
{/if}
