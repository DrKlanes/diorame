// Writes the QuickShape sheet and prints its checks: node tools/quickshape/generate.mjs [outDir]
// scene.ts imports app modules (TypeScript), so it is bundled with esbuild (installed with Vite), as in tools/draw-stress.
// Exit 1 if a case is recognized as the wrong kind, an «almost» case is recognized, or a closed Ink outline has a pore.
import { build } from 'esbuild';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.argv[2] ?? join(here, 'out'));
const tmp = join(outDir, '.sheet.mjs');
mkdirSync(outDir, { recursive: true });
await build({ entryPoints: [join(here, 'scene.ts')], bundle: true, format: 'esm', platform: 'node', outfile: tmp, logLevel: 'warning' });
const { buildSheet } = await import(pathToFileURL(tmp).href);
rmSync(tmp);

const { data, checks } = buildSheet();
const file = join(outDir, 'quickshape-lamina.dior');
writeFileSync(file, JSON.stringify(data));

let bad = 0;
for (const c of checks) {
	const kindOk = c.got === (c.expected === 'null' ? null : c.expected);
	// Tapered closes with zero width where the hand started (the calligraphic loop, decided): its pinch is reported, not failed.
	const tapered = c.row.startsWith('Tapered');
	const seamOk = !c.seam || c.seam.holes === 0 || tapered;
	if (!kindOk || !seamOk) bad++;
	const seam = c.seam ? `  costura: ${c.seam.holes}/${c.seam.probes} sin tinta${tapered && c.seam.holes ? ' (pellizco de Tapered, esperado)' : ''}` : '';
	console.log(`${kindOk && seamOk ? 'ok  ' : 'MAL '} ${c.row.padEnd(16)} ${c.name.padEnd(26)} → ${String(c.got).padEnd(8)}${seam}`);
}
console.log(`\n${checks.length - bad}/${checks.length} ok → ${file}`);
process.exitCode = bad ? 1 : 0;
