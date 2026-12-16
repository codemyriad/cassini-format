<script lang="ts">
	import { onMount } from 'svelte';

	// Shown only to visitors the old address redirected here with ?from=cassini.
	let shown = $state(false);

	onMount(() => {
		const url = new URL(location.href);
		if (url.searchParams.get('from') !== 'cassini') return;
		shown = true;
		url.searchParams.delete('from');
		// Keep history.state: SvelteKit stores its navigation index there.
		history.replaceState(history.state, '', url);
	});
</script>

{#if shown}
	<aside class="notice" aria-label="Name change">
		<div class="shell notice__in">
			<p>Cassini is now Zirmeto. Same team, same files.</p>
			<button type="button" aria-label="Dismiss" onclick={() => (shown = false)}>
				<span aria-hidden="true">×</span>
			</button>
		</div>
	</aside>
{/if}

<style>
	.notice {
		background: var(--blue-wash);
		border-bottom: 1px solid var(--blue-rule);
		font-size: 13px;
	}
	.notice__in {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
	p {
		margin: 0;
		color: var(--fg);
	}
	button {
		flex: none;
		width: 40px;
		height: 40px;
		margin-right: -12px;
		font: inherit;
		font-size: 20px;
		line-height: 1;
		color: var(--fg-3);
		background: none;
		border: 0;
		cursor: pointer;
	}
	button:hover {
		color: var(--fg);
	}
</style>
