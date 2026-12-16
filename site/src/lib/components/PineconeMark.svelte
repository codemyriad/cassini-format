<script lang="ts">
	// The Zirmeto mark: six arcs closing into a pinecone, with a stem. Drawn in
	// the current text colour.
	const parts = [
		'M42.48 85.26 A8 8 0 0 1 57.52 85.26',
		'M35.87 80.49 A16 16 0 0 1 64.13 80.49',
		'M30.58 73.89 A24 24 0 0 1 69.42 73.89',
		'M27.77 64.98 A32 32 0 0 1 72.23 64.98',
		'M28.80 54.08 A40 40 0 0 1 71.20 54.08',
		'M36.77 41.86 A48 48 0 0 1 63.23 41.86',
		'M50 38 L50 31'
	];
</script>

<svg viewBox="0 0 100 100" width="28" height="28" aria-hidden="true">
	<g
		transform="translate(50 50) scale(1.17) translate(-50 -58.15)"
		fill="none"
		stroke="currentColor"
		stroke-width="5.4"
		stroke-linecap="round"
	>
		{#each parts as d (d)}<path {d} />{/each}
	</g>
</svg>

<style>
	svg {
		display: block;
		flex: none;
	}
</style>
