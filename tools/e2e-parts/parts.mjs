// Which files of e2e/ each machine of the CI runs (checks.yml), so that they all end at about the same time. Playwright's own --shard gives
// each the same number of tests, and some take three minutes and others one second.
//   node tools/e2e-parts/parts.mjs 5 8            the files of part 5 of 8
//   node tools/e2e-parts/parts.mjs --measure <run> [<run>…]   writes times.json from finished runs of Checks (needs gh)
// A file that is not in times.json yet counts as an ordinary one: nothing has to be done when one is added.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const TIMES = new URL('times.json', import.meta.url), ORDINARY = 45;
export const specs = () => readdirSync(new URL('../../e2e/', import.meta.url)).filter(f => f.endsWith('.spec.ts')).sort();
export const times = () => JSON.parse(readFileSync(TIMES, 'utf8'));

/** The longest first, each to the part with the least so far. */
export function share(files, seconds, parts) {
	const all = Array.from({ length: parts }, () => ({ files: [], seconds: 0 })), of = f => seconds[f] ?? ORDINARY;
	for (const f of [...files].sort((a, b) => of(b) - of(a) || a.localeCompare(b))) {
		const least = all.reduce((a, b) => (b.seconds < a.seconds ? b : a));
		least.files.push(f); least.seconds += of(f);
	}
	return all;
}

/** Seconds of each file in the log of a run: what its tests take one after the other. */
export function secondsIn(log) {
	const seconds = {};
	for (const [, file, n, unit] of log.matchAll(/✓\s+\d+ e2e\/([\w.]+\.spec\.ts):.* \((\d+(?:\.\d+)?)(ms|s|m)\)/g)) seconds[file] = (seconds[file] ?? 0) + n * { ms: .001, s: 1, m: 60 }[unit];
	return seconds;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const [first, ...rest] = process.argv.slice(2);
	if (first === '--measure') {
		const runs = rest.map(run => secondsIn(execFileSync('gh', ['run', 'view', run, '--log'], { encoding: 'utf8', maxBuffer: 1 << 28 })));
		const mean = f => { const of = runs.map(r => r[f]).filter(Boolean); return of.length && Math.max(1, Math.round(of.reduce((a, b) => a + b) / of.length)); };
		writeFileSync(TIMES, JSON.stringify(Object.fromEntries(specs().map(f => [f, mean(f)]).filter(([, s]) => s)), null, '\t') + '\n');
	} else {
		const part = share(specs(), times(), Number(rest[0]))[first - 1];
		if (!part?.files.length) throw new Error(`no part ${first} of ${rest[0]}`);
		console.log(part.files.map(f => `e2e/${f}`).join(' '));
	}
}
