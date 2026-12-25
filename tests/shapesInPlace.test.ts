// Nothing changes a shape in place: a change is another object. The safety copy counts on it (utils/copyBlocks.ts: a block already
// stored is not written again while its shapes are the same objects), and so do the canvas caches and «is it saved?».
import { describe, expect, it } from 'vitest';
import { CATALOGUE } from './helpers/actions';
import { richState, run } from './helpers/fixtures';

const freeze = (value: unknown): void => {
	if (!value || typeof value !== 'object' || Object.isFrozen(value)) return;
	Object.freeze(value);
	Object.values(value).forEach(freeze);
};

describe('no action changes a shape in place', () => {
	it('and one that did would be caught here', () => {
		const s = richState(1);
		freeze(s.shapes);
		expect(() => { s.shapes[0].points[0].x += 1; }).toThrow(TypeError);
	});

	it.each(CATALOGUE.map(e => [e.label, e] as const))('%s', (_label, entry) => {
		let s = richState(1);
		for (const action of [...(entry.setup ?? []), entry.action]) {
			freeze(s.shapes);
			s.history.forEach(h => freeze(h.shapes));
			s = run(s, action);
		}
	});
});
