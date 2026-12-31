<script lang="ts">
	type Props = {
		oncopy?: () => void;
		onexport?: () => void;
		ondelete?: () => void;
	};

	const { oncopy, onexport, ondelete }: Props = $props();
</script>

<div class="modal-box">
	<form method="dialog" class="modal-backdrop">
		<div class="flex flex-col gap-4">
			<h3 class="text-lg font-bold text-primary-content">Character options</h3>

			<button class="btn btn-secondary" onclick={() => oncopy?.()}>
				Copy
			</button>
			<button class="btn btn-secondary" onclick={() => onexport?.()}>
				Export
			</button>
			<button
				class="btn btn-warning"
				onclick={() => confirm('Are you sure?') && ondelete?.()}
			>
				Delete
			</button>
		</div>
	</form>
</div>
<form method="dialog" class="modal-backdrop">
	<button>close</button>
</form>
