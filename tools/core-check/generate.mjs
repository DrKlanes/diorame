// Writes the drawings of the core's checks: node tools/core-check/generate.mjs [outDir]
import { build } from 'esbuild';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.argv[2] ?? join(here, 'out'));
const tmp = join(outDir, '.scenes.mjs');

mkdirSync(outDir, { recursive: true });
await build({ entryPoints: [join(here, 'scenes.ts')], bundle: true, format: 'esm', platform: 'node', outfile: tmp, logLevel: 'warning' });
const { everything, load } = await import(pathToFileURL(tmp).href);
for (const { name, data } of [everything(), load('nucleo-pequeno', 40), load('nucleo-mediano', 400), load('nucleo-cargado', 3000), load('nucleo-seis', 240, 6), load('nucleo-diez', 400, 10)]) {
	const file = join(outDir, `${name}.dior`);
	writeFileSync(file, JSON.stringify(data));
	console.log(`${name}.dior  ${(statSync(file).size / 1048576).toFixed(1)} MB  ${data.shapes.length} shapes  ${data.shapes.reduce((n, s) => n + s.points.length, 0)} outline points`);
}
