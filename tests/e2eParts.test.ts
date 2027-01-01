// How the CI shares out the tests of e2e/ among its machines (tools/e2e-parts/parts.mjs): every file in one part, and only in one.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error A tool of plain JavaScript, with no types.
import * as tool from '../tools/e2e-parts/parts.mjs';

type Part = { files: string[]; seconds: number };
const { secondsIn, share, specs, times } = tool as {
	secondsIn(log: string): Record<string, number>; share(files: string[], seconds: Record<string, number>, parts: number): Part[]; specs(): string[]; times(): Record<string, number>;
};
const workflow = readFileSync('.github/workflows/checks.yml', 'utf8');
const parts = workflow.match(/part: \[([\d, ]+)\]/)![1].split(',').map(Number);

describe('the parts of the end-to-end tests', () => {
	it('carry every file once, and none of them carries much more than the others', () => {
		const shares = share(specs(), times(), parts.length);
		expect(shares.flatMap(p => p.files).sort()).toEqual(specs());
		const mean = shares.reduce((sum, p) => sum + p.seconds, 0) / parts.length;
		for (const p of shares) { expect(p.files.length).toBeGreaterThan(0); expect(p.seconds).toBeLessThan(mean * 1.35); }
	});

	it('are as many as machines there are', () => {
		expect(parts).toEqual(parts.map((_, i) => i + 1));
		expect(workflow).toContain(`parts.mjs \${{ matrix.part }} ${parts.length})`);
	});

	it('name files that Playwright does not take for others: it reads them as expressions', () => {
		for (const f of specs()) expect(specs().filter(g => new RegExp(`e2e/${f}`).test(`/app/e2e/${g}`))).toEqual([f]);
	});

	it('a new file goes in without being measured, and the log of a run is what measures', () => {
		expect(share(['new.spec.ts'], {}, 2)[0].files).toEqual(['new.spec.ts']);
		expect(secondsIn('x\t✓  1 e2e/a.spec.ts:3:1 › one (1.5s)\nx\t✓  2 e2e/a.spec.ts:9:1 › two › three (2) (500ms)\nx\t✓  3 e2e/b.spec.ts:1:1 › long (1.2m)')).toEqual({ 'a.spec.ts': 2, 'b.spec.ts': 72 });
	});
});
