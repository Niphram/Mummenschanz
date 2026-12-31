<script lang="ts">
	import Alert from '#lib/atoms/alert.svelte';

	import { useGDrive } from '../sync/gdrive';
	import { useDialog } from './dialog-provider.svelte';
	import GdriveSyncDialog from './dialogs/gdrive-sync-dialog.svelte';

	const gdrive = useGDrive();
	const { openDialog } = useDialog();

	type Props = {
		onDone?: () => Promise<void> | void;
	};

	const { onDone }: Props = $props();
</script>

{#if gdrive.state === 'AUTHENTICATED'}
	<div class="mx-auto max-w-3xl">
		<Alert>
			Google Drive feature is enabled, click here to synchronize your characters

			{#snippet actionChildren()}
				<button
					class="btn btn-primary btn-sm"
					onclick={() => openDialog(GdriveSyncDialog, { onDone })}
				>
					Sync
				</button>
			{/snippet}
		</Alert>
	</div>
{/if}
