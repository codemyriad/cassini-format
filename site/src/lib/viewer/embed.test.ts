import { describe, expect, it, vi } from 'vitest';
import { CASSINI_EMBED_SRC, CASSINI_EMBED_VERSION, loadCassiniEmbed } from './embed';

describe('the Cassini embed this site loads', () => {
	it('is one exact published version, not a moving channel', () => {
		expect(CASSINI_EMBED_VERSION).not.toMatch(/^v\d+$/);
		expect(CASSINI_EMBED_SRC).toBe(
			`https://dist.gocassini.com/embed/${CASSINI_EMBED_VERSION}/viewer.js`
		);
	});
});

it('rejects a script that did not register the viewer and allows a retry', async () => {
	const scripts: { onload: () => void; remove: () => void }[] = [];
	let registered = false;
	vi.stubGlobal('customElements', { get: () => registered });
	vi.stubGlobal('document', {
		createElement: () => ({ remove: vi.fn() }),
		head: { appendChild: (script: (typeof scripts)[number]) => scripts.push(script) }
	});
	try {
		const first = loadCassiniEmbed();
		expect(loadCassiniEmbed()).toBe(first);
		scripts[0]!.onload();
		await expect(first).rejects.toThrow('could not load');
		expect(scripts[0]!.remove).toHaveBeenCalledOnce();
		const retry = loadCassiniEmbed();
		registered = true;
		scripts[1]!.onload();
		await expect(retry).resolves.toBeUndefined();
	} finally {
		vi.unstubAllGlobals();
	}
});
