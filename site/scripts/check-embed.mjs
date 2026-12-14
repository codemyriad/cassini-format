#!/usr/bin/env node
// Check that the pinned Cassini embed can do what this site asks of it.
//
//   node scripts/check-embed.mjs            # the version pinned in embed.ts
//   node scripts/check-embed.mjs <url>      # any viewer.js, e.g. a local build
//
// CassiniEmbed.svelte relies on features of the embed contract that only some
// published versions have. A pin to a version without them still loads, but
// renders the wrong layout, ignores the site's palette and theme, and never
// reports playback errors. This fails CI (and the manual deploy steps in
// README.md) instead; `npm run build` does not run it, because it needs the
// network. Each feature below
// leaves a string in the minified bundle that no older build contains.

import { readFileSync, writeFileSync } from 'node:fs';

const REQUIRED = [
	['layout="inline"', 'data-layout="inline"'],
	['--cassini-color-* palette', '--cassini-color-base-100'],
	['--cassini-font-sans', '--cassini-font-sans'],
	['live theme attribute', 'observedAttributes'],
	['playbackerror event', 'playbackerror']
];

const file = new URL('../src/lib/viewer/embed.ts', import.meta.url);
const pinned = readFileSync(file, 'utf8');
const declaration = /CASSINI_EMBED_VERSION = '([^']+)'/;
const current = declaration.exec(pinned)?.[1];
if (!current) throw new Error('Cannot locate CASSINI_EMBED_VERSION in embed.ts');
const update = process.argv[2] === '--update';
const version = update ? process.argv[3] : current;
if (!version || !/^[0-9A-Za-z][0-9A-Za-z.-]{0,63}$/.test(version) || /^v[0-9]+$/.test(version)) {
	throw new Error('Provide an exact published version, for example npm run update:embed -- main-51cc71e1');
}
const override = !update && process.argv[2];
const src = override || `https://dist.gocassini.com/embed/${version}/viewer.js`;

const fetchText = async (url) => {
	const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
	if (!override && response.redirected) throw new Error(`${url} redirected away from its pin`);
	if (!response.ok) throw new Error(`${url}: ${response.status}`);
	if (String(url).endsWith('.css') && !response.headers.get('content-type')?.startsWith('text/css')) {
		throw new Error(`${url} is not a stylesheet`);
	}
	if (!override && !response.headers.get('cache-control')?.includes('immutable')) {
		throw new Error(`${url} is not served as an immutable version`);
	}
	const text = await response.text();
	if (!text.trim()) throw new Error(`${url} is empty`);
	return text;
};

const script = await fetchText(src);
await fetchText(new URL('viewer.css', src));
const translation = JSON.parse(await fetchText(new URL('i18n/de.json', src)));
if (!translation?.common) throw new Error('Invalid viewer translation file');
const missing = REQUIRED.filter(([, marker]) => !script.includes(marker)).map(([feature]) => feature);
if (missing.length) {
	console.error(`check-embed: ${src} lacks what CassiniEmbed.svelte uses: ${missing.join(', ')}.`);
	console.error('check-embed: choose a compatible version with npm run update:embed -- <version>');
	process.exit(1);
}
console.log(`check-embed: ${src} has every feature this site uses.`);

if (update && version !== current) {
	writeFileSync(file, pinned.replace(declaration, `CASSINI_EMBED_VERSION = '${version}'`));
	console.log(`Updated src/lib/viewer/embed.ts from ${current} to ${version}.`);
}
