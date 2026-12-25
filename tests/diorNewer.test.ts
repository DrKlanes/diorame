// A file from a newer Diorame is not linked for overwriting (isFromNewerVersion): this version would drop what it does not
// know. And no file of this version or of any before may be taken for one: «Guardar» would start asking where.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { initialState } from '../src/components/strata/StrataContext';
import { buildDiorData, isFromNewerVersion } from '../src/utils/diorPayload';
import { DIOR_FORMAT_VERSION } from '../src/utils/projectMeta';
import type { AppState } from '../src/types/strataTypes';

const point = { x: 0, y: 0 };
const shapes = [{ id: 'a', color: '#000000', zIndex: 0, points: [point] }];
const state = { ...initialState, shapes } as unknown as AppState;
const meta = (formatVersion: number) => ({ formatVersion, ...initialState.projectMeta, shapeCount: 1, thumbnail: null });
const saved = (s: AppState = state) => JSON.parse(JSON.stringify(buildDiorData(s, 'mío', meta(DIOR_FORMAT_VERSION))));
const newer = (json: unknown) => isFromNewerVersion(json, initialState);

describe('a file from a newer version', () => {
	it('is told by its number, by a field or by a kind of shape this one does not know', () => {
		expect(newer({ ...saved(), meta: meta(DIOR_FORMAT_VERSION + 1) })).toBe(true);
		expect(newer({ ...saved(), somethingNew: null })).toBe(true);
		expect(newer({ ...saved(), shapes: [...shapes, { ...shapes[0], type: 'something new' }] })).toBe(true);
	});

	it('not one of this version, with every optional field in it', () => {
		expect(newer(saved())).toBe(false);
		expect(newer(saved({ ...state, layerPositions: { 0: 1 } } as unknown as AppState))).toBe(false);
	});

	it.each(['public/examples/diorame_onboarding.dior', 'tools/svg-diff/fixtures/text-legacy-v3.17.55.dior'])('nor one from before: %s', file => {
		expect(newer(JSON.parse(readFileSync(file, 'utf8')))).toBe(false);
	});

	it('nor one of before v2.3.0, when two fields had another name, nor a damaged one', () => {
		expect(newer({ shapes, totalLayers: 1, lineMode: 'ink', currentLineThickness: 4, tool: 'line' })).toBe(false);
		expect(newer({ shapes: [null, 3, { type: null }], meta: 'x' })).toBe(false);
	});
});
