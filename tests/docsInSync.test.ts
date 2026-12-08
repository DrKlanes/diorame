/// <reference types="node" />
// Docs in sync (v3.28.8). A version bump without its changelog entry fails here, so the documentation
// cannot fall behind silently: add the «### X.Y.Z · …» entry to REFERENCE.md Appendix C in the same commit.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../src/constants/version';

const reference = readFileSync(join(__dirname, '..', 'src', 'REFERENCE.md'), 'utf8');

describe('docs in sync', () => {
	it('REFERENCE.md Appendix C has an entry for the current version', () => {
		expect(reference).toContain(`### ${APP_VERSION} ·`);
	});

	it('the Appendix C title names the current version', () => {
		expect(reference).toMatch(new RegExp(`## Appendix C: Changelog Highlights \\(1\\.7\\.3 → ${APP_VERSION.replace(/\./g, '\\.')}\\)`));
	});
});
