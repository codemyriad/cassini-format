import type { ReadResult } from '../reader/cassini';
import type {
	DisplayTranscriptV1,
	DisplayTranscriptToken,
	TranscriptWordsV1
} from '../vendor/cassini-viewer/src/core/types';
import { tokensPreserveText } from '../vendor/cassini-viewer/src/core/wordInteraction';
import { buildTranscriptIndex } from '../vendor/cassini-viewer/src/core/transcript';
import {
	buildTranscriptWordsFromPortable,
	buildReadableTranscriptFromPortable,
	buildDisplayTranscriptFromArtifacts,
	type PortableMeetingManifest
} from '../vendor/cassini-viewer/src/viewer/portable';
import type { DataProvider } from '../vendor/cassini-viewer/src/viewer/dataProvider';
import type { LoadedArtifact } from '../vendor/cassini-viewer/src/viewer/loadArtifact';

// The pinned viewer treats non-ASCII letters as punctuation. When the prose
// matches the source exactly, use its existing seek boundaries, including
// phrases without spaces. Leave rewritten prose to the viewer's aligner.
function preserveUnicodeTimings(transcript: TranscriptWordsV1, display: DisplayTranscriptV1) {
	const segments = new Map(transcript.segments.map((segment) => [segment.id, segment]));
	for (const block of display.blocks) {
		if (!/(?=\P{ASCII})[\p{L}\p{M}\p{N}]/u.test(block.text)) continue;
		const words = block.sourceSegmentIds.flatMap((id) => segments.get(id)?.words ?? []);
		let cursor = 0;
		let wordCount = 0;
		let timedWordCount = 0;
		let earliest = Infinity;
		let latest = -Infinity;
		const tokens: DisplayTranscriptToken[] = [];
		for (const { id, text, startMs, endMs } of words) {
			const spaceBefore = block.text[cursor] === ' ';
			cursor += text.length + Number(spaceBefore);
			// Keep punctuation outside buttons, but retain internal punctuation
			// and combining marks within the single interval the file supplies.
			const match = /^([^\p{L}\p{N}]*)([\p{L}\p{N}](?:.*[\p{L}\p{M}\p{N}])?)(.*)$/u.exec(text);
			if (!match) {
				tokens.push({ text, spaceBefore, kind: 'punctuation', sourceWordIds: [] });
				continue;
			}
			const [, before, word, after] = match;
			if (before) {
				tokens.push({ text: before, spaceBefore, kind: 'punctuation', sourceWordIds: [] });
			}
			wordCount++;
			const token: DisplayTranscriptToken = {
				text: word!,
				spaceBefore: spaceBefore && !before,
				kind: 'word',
				sourceWordIds: [],
				alignment: 'none'
			};
			if (Number.isInteger(startMs) && Number.isInteger(endMs) && startMs >= 0 && endMs >= startMs) {
				token.startMs = startMs;
				token.endMs = endMs;
				token.alignment = 'source';
				if (id) token.sourceWordIds.push(id);
				timedWordCount++;
				earliest = Math.min(earliest, startMs);
				latest = Math.max(latest, endMs);
			}
			tokens.push(token);
			if (after) {
				tokens.push({ text: after, spaceBefore: false, kind: 'punctuation', sourceWordIds: [] });
			}
		}
		if (!wordCount || !tokensPreserveText(block.text, tokens)) continue;
		block.tokens = tokens;
		if (timedWordCount) {
			block.startMs = earliest;
			block.endMs = latest;
		} else {
			block.endMs = Math.max(block.startMs, block.endMs);
		}
		block.wordCount = wordCount;
		block.timedWordCount = timedWordCount;
		block.timingCoverage = timedWordCount / wordCount;
	}
}

/** Feed verified reader output through Cassini's own portable display projection. */
export function toViewerArtifact(read: ReadResult, audioSrc: string): LoadedArtifact {
	if (!read.manifest || !read.transcript) throw new Error('No embedded transcript is available.');
	const portable: PortableMeetingManifest = {
		...read.manifest,
		transcript: { items: read.transcript.words }
	};
	const transcript = buildTranscriptWordsFromPortable(portable, audioSrc);
	const readableTranscript = buildReadableTranscriptFromPortable(portable, transcript);
	const displayTranscript = buildDisplayTranscriptFromArtifacts(transcript, readableTranscript);
	preserveUnicodeTimings(transcript, displayTranscript);
	const timing = read.manifest.provenance?.wordTimings;
	const wordEndsBoundedByAudio =
		!!timing &&
		typeof timing === 'object' &&
		'endsBoundedByAudio' in timing &&
		timing.endsBoundedByAudio === true;
	return {
		transcript,
		readableTranscript,
		displayTranscript,
		index: buildTranscriptIndex(transcript),
		audioSrc,
		summary: null,
		captionsSrc: null,
		chaptersSrc: null,
		metadata: null,
		timingPrecision: {
			level: 'word',
			label: 'Word-timed',
			detail: 'Word timings supplied by the file.'
		},
		wordEndsBoundedByAudio,
		availableTranscripts: [
			{ id: read.transcript.entry.id, label: 'Transcript', description: '', isDefault: true }
		],
		currentTranscriptId: read.transcript.entry.id
	};
}

/** The adapter supplies already-read bytes; the viewer never uploads a local file. */
export function singleArtifactProvider(artifact: LoadedArtifact): DataProvider {
	return {
		loadCatalog: async () => null,
		loadMeetingForEntry: async () => artifact,
		loadMeetingSummary: async () => null,
		switchTranscript: async () => artifact,
		loadBundledArtifact: async () => artifact
	};
}
