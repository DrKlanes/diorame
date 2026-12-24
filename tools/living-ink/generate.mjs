// Writes the «Tinta viva» scenes as .dior files: node tools/living-ink/generate.mjs [outDir]
// scene.ts imports app modules (TypeScript), so it is bundled in memory with esbuild (already installed with Vite).
import { build } from 'esbuild';
import { mkdirSync, writeFileSync, statSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.argv[2] ?? join(here, 'out'));
const tmp = join(outDir, '.scene.mjs');

mkdirSync(outDir, { recursive: true });
await build({ entryPoints: [join(here, 'scene.ts')], bundle: true, format: 'esm', platform: 'node', outfile: tmp, logLevel: 'warning' });
const { thickScene, hatchScene, loadScene, sampleScene } = await import(pathToFileURL(tmp).href);

for (const { name, data } of [thickScene(), hatchScene(), sampleScene(), loadScene(600), loadScene(2000)]) {
	const file = join(outDir, `${name}.dior`);
	writeFileSync(file, JSON.stringify(data));
	const pts = data.shapes.reduce((a, s) => a + s.points.length, 0);
	console.log(`${name}.dior  ${(statSync(file).size / 1048576).toFixed(1)} MB  ${data.shapes.length} strokes  ${pts} outline points`);
}
rmSync(tmp);
console.log(`\n→ ${outDir}`);
