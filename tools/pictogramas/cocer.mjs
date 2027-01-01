// Los pictogramas de la interfaz nueva: fuentes.json -> src/components/strata/newui/pictograms.json. Las reglas, en docs/pictogramas.md.
//   node tools/pictogramas/cocer.mjs            los cuece
//   node tools/pictogramas/cocer.mjs lamina.svg  y escribe además la lámina de la familia entera, a 22 px y en los dos temas
// Los que usa el visor van también en newui/viewer/pictograms.json: un móvil se descarga esos y no la familia.
// fuentes.json: cada pictograma perfecto, «línea•x y r•x y r» o «línea|mancha maciza». pulso.mjs le da la irregularidad de la familia.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import svgpath from 'svgpath';
import { pulso } from './pulso.mjs';

const here = file => fileURLToPath(new URL(file, import.meta.url));
export const OUT = here('../../src/components/strata/newui/pictograms.json');
export const OUT_VIEWER = here('../../src/components/strata/newui/viewer/pictograms.json');
/** Los del visor, la mesa y «Enviar al móvil». */
export const VIEWER = ['close', 'open', 'recentre', 'EFFECTS', 'darkPaper', 'FOCAL', 'DISTANCE', 'grunge', 'particles', 'wiggle', 'livingInk', 'vignette',
	'shadow', 'marks', 'onTable0', 'onTable1', 'onTable2', 'onTable3', 'phone', 'phoneWide', 'tablet', 'monitor', 'owl'];
const short = d => d ? svgpath(d).round(2).rel().round(2).toString() : '';

/** El texto del archivo cocido: una línea por pictograma. `only`: esos nada más. */
export function cocer(only) {
	const baked = Object.entries(JSON.parse(fs.readFileSync(here('fuentes.json'), 'utf8'))).filter(([key]) => !only || only.includes(key)).map(([key, drawing]) => {
		const { l, s } = pulso(drawing);
		return `\t${JSON.stringify(key)}: ${JSON.stringify({ line: short(l), solid: short(s) })}`;
	});
	return `{\n${baked.join(',\n')}\n}\n`;
}

/** La familia entera, para mirar uno nuevo entre los demás: si se nota cuál es, se rehace. */
function lamina(family) {
	const all = Object.entries(family), COLS = 12, W = 92, H = 62, tall = Math.ceil(all.length / COLS) * H + 20;
	const theme = (y, body, ink) => `<g transform="translate(0 ${y})"><rect width="${COLS * W}" height="${tall}" fill="${body}"/>${all.map(([key, { line, solid }], i) =>
		`<g transform="translate(${(i % COLS) * W + W / 2} ${Math.floor(i / COLS) * H + 30})"><g transform="translate(-11 -11) scale(${22 / 24})"><path d="${line}" fill="none" stroke="${ink}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="${solid}" fill="${ink}"/></g><text y="26" text-anchor="middle" font-family="sans-serif" font-size="8" fill="${ink}" opacity=".6">${key}</text></g>`).join('')}</g>`;
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${COLS * W}" height="${2 * tall}">${theme(0, '#f7f5f0', '#1b1b1a')}${theme(tall, '#1b1b1a', '#f3f1ec')}</svg>\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const text = cocer();
	fs.writeFileSync(OUT, text);
	fs.writeFileSync(OUT_VIEWER, cocer(VIEWER));
	if (process.argv[2]) fs.writeFileSync(process.argv[2], lamina(JSON.parse(text)));
}
