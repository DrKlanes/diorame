// Builds the Lab ↔ Diorame sheets of tools/port-lab (see README.md). Run from a folder with puppeteer-core installed
// (as tools/load-timing): node <app>/tools/port-lab/run.mjs <profileDir> [lab=v23.32]
// Headless Chrome with its own throwaway profile; the dev server on :3000 and the Lab sources on :8777 must be up.
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
const puppeteer = (await import(pathToFileURL(createRequire(path.join(process.cwd(), 'x.js')).resolve('puppeteer-core')).href)).default;
const HERE = path.dirname(fileURLToPath(import.meta.url));
const [profile, labTag = 'v23.32'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, userDataDir: profile,
	args: ['--no-first-run', '--window-size=1366,1024'], defaultViewport: { width: 1366, height: 1024 } });
const page = await browser.newPage();
await page.goto('http://localhost:3000/', { waitUntil: 'networkidle2', timeout: 120000 });
await new Promise(r => setTimeout(r, 3000));
for (const f of [path.join(HERE, '..', 'draw-stress', 'harness', 'markeredge.js'), path.join(HERE, 'compare.js')]) await page.evaluate(fs.readFileSync(f, 'utf8'));
const rows = JSON.parse(await page.evaluate(`(async () => JSON.stringify(await __portLab({ lab: '${labTag}' })))()`));
// One JPEG per case: Lab | Diorame | |Δ|×8 (the whole frame at half size), and the same three at 1:1 on a 360×270 crop.
for (const r of rows) {
	const jpg = await page.evaluate(async (r) => {
		const ld = u => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = u; });
		const [a, b, d] = await Promise.all([ld(r.lab), ld(r.dio), ld(r.diff)]);
		const w = a.width / 2, h = a.height / 2, cw = 360, ch = 270, cx = Math.round(a.width * .42), cy = Math.round(a.height * .38), g = 8;
		const c = document.createElement('canvas'); c.width = 3 * w + 2 * g; c.height = h + g + ch; const x = c.getContext('2d');
		x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
		[a, b, d].forEach((im, i) => { x.drawImage(im, i * (w + g), 0, w, h); x.drawImage(im, cx, cy, cw, ch, i * (w + g) + (w - cw) / 2, h + g, cw, ch); });
		return c.toDataURL('image/jpeg', .88);
	}, r);
	fs.writeFileSync(path.join(HERE, `${r.id}.jpg`), Buffer.from(jpg.split(',')[1], 'base64'));
}
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lab ${labTag} ↔ Diorame</title>
<style>body{font:14px/1.45 system-ui,sans-serif;margin:16px;max-width:1500px;color:#222;background:#fafafa}h1{font-size:20px}h2{font-size:15px;margin:28px 0 6px}
img{width:100%;height:auto;border:1px solid #ddd}table{border-collapse:collapse}td,th{padding:3px 10px;border-bottom:1px solid #ddd;text-align:left}.n{font-variant-numeric:tabular-nums}.cap{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;font-weight:600;margin:0 0 4px}.cap span:last-child{color:#666}</style>
<h1>Super Riso Lab ${labTag} ↔ Diorame — mismas entradas, misma semilla</h1>
<p><b>Cómo leer cada lámina.</b> Tres planchas: a la izquierda lo que pinta el Lab, en el centro lo que pinta Diorame con la misma escena, los mismos ajustes, colores y semilla, y a la derecha en qué píxeles se diferencian (multiplicado por 8 para que se vea): <b>blanco = idénticos</b>, gris o negro = distintos. Una plancha derecha casi blanca es lo que se busca. La fila de abajo es lo mismo a tamaño real, en un recorte del centro.</p>
<p>Cada lámina: <b>Lab</b> | <b>Diorame</b> | <b>|Δ| ×8</b> (blanco = igual), el fotograma entero a media escala y debajo un recorte 1:1. Fuente: la escena de ejemplo en CINEMA sin Super Riso,
960 × 720; parámetros, rotuladores, sprays y mapa de orientación de Diorame para los dos motores. Residuo del instrumento (el Lab pinta por bloques con margen,
Diorame el fotograma entero): |Δ| medio 0,001–0,010.</p>
<table><tr><th>Caso</th><th class="n">|Δ| medio</th><th class="n">% píx. &gt; 16</th><th class="n">máx.</th><th>Entradas</th></tr>
${rows.map(r => `<tr><td><a href="#${r.id}">${esc(r.label)}</a></td><td class="n">${r.meanAbs}</td><td class="n">${r.pctOver16}</td><td class="n">${r.max}</td><td>${esc(r.note)}</td></tr>`).join('\n')}</table>
${rows.map(r => `<h2 id="${r.id}">${esc(r.label)} — |Δ| ${r.meanAbs} · ${r.pctOver16} % &gt; 16 · máx. ${r.max}</h2><div class="cap"><span>Lab v23.32</span><span>Diorame</span><span>Diferencias ×8 — blanco = igual</span></div><img src="${r.id}.jpg" alt="${esc(r.label)}">`).join('\n')}
`;
fs.writeFileSync(path.join(HERE, 'index.html'), html);
console.log(JSON.stringify(rows.map(r => [r.id, r.meanAbs, r.pctOver16, r.max, r.note])));
await browser.close();
