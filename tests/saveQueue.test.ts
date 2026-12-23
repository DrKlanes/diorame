// Saves go one after another (utils/saveQueue.ts). What performSave does with its turn is in e2e/save.spec.ts.
import { describe, it, expect } from 'vitest';
import { inTurn, savesWaiting } from '../src/utils/saveQueue';

const gate = () => {
	let open = () => {};
	const passed = new Promise<void>(resolve => { open = resolve; });
	return { open, passed };
};
const settle = () => new Promise(resolve => { setTimeout(resolve); });

describe('save queue', () => {
	it('a slow save ends before the next one starts', async () => {
		const slow = gate();
		const log: string[] = [];
		const first = inTurn(async () => { log.push('1 starts'); await slow.passed; log.push('1 ends'); });
		const second = inTurn(async () => { log.push('2'); });
		await settle();
		expect(log).toEqual(['1 starts']);
		expect(savesWaiting()).toBe(1);
		slow.open();
		await Promise.all([first, second]);
		expect(log).toEqual(['1 starts', '1 ends', '2']);
		expect(savesWaiting()).toBe(0);
	});

	it('a save that fails says so and does not hold up the next', async () => {
		const failed = inTurn(async () => { throw new Error('disk'); });
		let ran = false;
		const next = inTurn(async () => { ran = true; });
		await expect(failed).rejects.toThrow('disk');
		await next;
		expect(ran).toBe(true);
	});
});
