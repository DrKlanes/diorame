// Super Riso · Fotocopia — the panel → engine mapping and the sanitising of what a .dior brings (Lab v23.40: Grain mode,
// «Escaneado»). Pure data: no WebGL. What the pixels look like is the Lab ↔ Diorame comparison of tools/port-lab.
import { describe, it, expect } from 'vitest';
import { XEROX_DEFAULTS, XEROX_SCAN_DEFAULT, XEROX_STYLE_ORDER, sanitizeXerox, applyXeroxStyle, xeroxStyleMatches, xeroxAutoList } from '../src/constants/superRisoXerox';
import { xeroxParams } from '../src/components/strata/canvas/superRiso/xeroxParams';
import { resolutionParams } from '../src/components/strata/canvas/superRiso/panel';
import type { XeroxSettings } from '../src/types/strataTypes';

const W = 960, RES = .85;
const params = (x: Partial<XeroxSettings>) => xeroxParams({ ...XEROX_DEFAULTS, ...x }, W, RES);

describe('Fotocopia · saneado', () => {
	it('el modo Grano y «Escaneado» sobreviven al saneado', () => {
		const x = sanitizeXerox({ ...XEROX_DEFAULTS, mode: 'grain', scan: .8 });
		expect(x.mode).toBe('grain');
		expect(x.scan).toBe(.8);
	});
	it('un archivo sin «Escaneado» (anterior a v3.28.0) abre con la copia de siempre', () => {
		const { scan: _scan, ...old } = XEROX_DEFAULTS;
		expect(sanitizeXerox(old).scan).toBe(XEROX_SCAN_DEFAULT);
		expect(sanitizeXerox({}).scan).toBe(XEROX_SCAN_DEFAULT);
	});
	it('un modo desconocido cae al modo por defecto y «Escaneado» se acota a 0–1', () => {
		expect(sanitizeXerox({ ...XEROX_DEFAULTS, mode: 'otro' }).mode).toBe('line');
		expect(sanitizeXerox({ ...XEROX_DEFAULTS, scan: 7 }).scan).toBe(1);
		expect(sanitizeXerox({ ...XEROX_DEFAULTS, scan: 'x' }).scan).toBe(XEROX_SCAN_DEFAULT);
	});
	it('reparto del color a mano (rv, Lab v23.46): escena nueva o estilo aplicado = veladuras; archivo anterior = el de siempre', () => {
		expect(XEROX_DEFAULTS.rv).toBe(2);
		expect(sanitizeXerox({}).rv).toBe(2);
		const { rv: _rv, ...old } = XEROX_DEFAULTS;
		expect(sanitizeXerox(old).rv).toBe(1);
		expect(applyXeroxStyle(sanitizeXerox(old), 'zine').rv).toBe(2);
		expect(xeroxParams(sanitizeXerox(old), W, RES).xlay).toBe(0);
		expect(params({}).xlay).toBe(1);
	});
	it('acuarela con Rosa quinacridona y Verde permanente claro (gv 4, Lab v23.47); lo guardado con gv 3 conserva los 7 + 7', () => {
		expect(XEROX_DEFAULTS.gv).toBe(4);
		expect(sanitizeXerox({}).gv).toBe(4);
		expect(sanitizeXerox({ ...XEROX_DEFAULTS, gv: 3 }).gv).toBe(3);
		const ids = (gv: 3 | 4, hand: XeroxSettings['hand']) => xeroxAutoList({ gv, hand }).map(m => m[0]);
		expect(ids(4, 'water')).toEqual(expect.arrayContaining(['quinRose', 'permGreenLight']));
		expect(ids(4, 'water')).toHaveLength(16);
		expect(ids(3, 'water')).toHaveLength(14);
		expect(ids(3, 'water')).not.toContain('quinRose');
		expect(ids(3, 'marker')).toEqual(ids(4, 'marker'));
		expect(applyXeroxStyle(sanitizeXerox({ ...XEROX_DEFAULTS, gv: 3 }), 'zine').gv).toBe(4);
	});
	it('«Foto fotocopiada» es un estilo de fábrica que se aplica y se reconoce', () => {
		expect(XEROX_STYLE_ORDER).toContain('grain');
		const x = applyXeroxStyle({ ...XEROX_DEFAULTS, scan: .9 }, 'grain');
		expect(x).toMatchObject({ style: 'grain', mode: 'grain', dark: .6, gens: 1, dirt: .4, screenSize: .37, hand: 'none', paper: 'copy', scan: XEROX_SCAN_DEFAULT });
		expect(xeroxStyleMatches(x, 'grain')).toBe(true);
		expect(xeroxStyleMatches({ ...x, scan: .5 }, 'grain')).toBe(false);
	});
});

describe('Fotocopia · parámetros del motor', () => {
	it('Línea y Trama con los valores por defecto no llevan nada del modo Grano ni mueven el escáner', () => {
		const rp = resolutionParams(RES, W);
		for (const mode of ['line', 'photo'] as const) {
			const p = params({ mode });
			expect(p).toMatchObject({ tone: 0, body: 0, gfine: 0, soft: .05 });
			expect(p.grain).toBe(.035 + (.14 - .035) * XEROX_DEFAULTS.screenSize);
			expect(p.scanBlur).toBe(Math.max(.05, .06 * rp.pxmm));
			expect(p.scanNoise).toBe(rp.scanNoise);
		}
	});
	it('Grano: los valores del Lab v23.40 (XTONE 4,5 · XTSOFT 1 · XBODY 0,5) y el deslizador con su tramo fino', () => {
		expect(params({ mode: 'grain' })).toMatchObject({ tone: 4.5, body: .5, soft: 1, photo: 0 });
		expect(params({ mode: 'grain', screenSize: 0 })).toMatchObject({ grain: .015, gfine: 1 });
		const mid = params({ mode: 'grain', screenSize: .15 });
		expect(mid.grain).toBeCloseTo(.025, 10); expect(mid.gfine).toBeCloseTo(.5, 10);
		expect(params({ mode: 'grain', screenSize: .3 })).toMatchObject({ grain: .035, gfine: 0 });
		const style = params({ mode: 'grain', screenSize: .37 });
		expect(style.grain).toBeCloseTo(.0455, 10); expect(style.gfine).toBe(0);
		expect(params({ mode: 'grain', screenSize: 1 }).grain).toBeCloseTo(.14, 10);
	});
	it('«Escaneado»: a la derecha sube a 0,20 mm y 75 % de ruido; a la izquierda solo baja el ruido', () => {
		const rp = resolutionParams(RES, W);
		const hi = params({ scan: 1 });
		expect(hi.scanBlur).toBeCloseTo(.2 * rp.pxmm, 10); expect(hi.scanNoise).toBeCloseTo(.75, 10);
		const lo = params({ scan: 0 });
		expect(lo.scanBlur).toBe(Math.max(.05, .06 * rp.pxmm)); expect(lo.scanNoise).toBe(0);
		const mid = params({ scan: .65 });
		expect(mid.scanBlur).toBeCloseTo(.13 * rp.pxmm, 10); expect(mid.scanNoise).toBeCloseTo((rp.scanNoise + .75) / 2, 10);
	});
	it('«Descuido» (Lab v23.42): a 0 % el color no se desplaza; por debajo del 10 % baja en recta; del 10 % arriba, lo de siempre', () => {
		expect(params({ sloppy: 0 }).offset).toBe(0);
		expect(params({ sloppy: .05 }).offset).toBeCloseTo(.155, 10);
		for (const sl of [.1, .4, .55, 1]) expect(params({ sloppy: sl }).offset).toBe(.1 + (2.2 - .1) * sl);
		// el desborde y el vaivén del borde no bajan de su suelo: tapan la máscara a ¼ de la acuarela
		expect(params({ sloppy: 0 })).toMatchObject({ sloppy: .25, wobMm: .3 });
	});
	it('acuarela (Lab v23.43): de 0 a 35 % de «Descuido» la aguada pasa en recta al campo a resolución completa y su vaivén baja a 0; del 35 % arriba, lo de siempre', () => {
		const water = (sl: number) => params({ hand: 'water', sloppy: sl });
		expect(water(0)).toMatchObject({ wFull: 1, wobMm: 0, sloppy: .25 });
		expect(water(.15).wFull).toBeCloseTo(1 - .15 / .35, 10);
		expect(water(.15).wobMm).toBeCloseTo((.3 + .9 * .15) * (.15 / .35), 10);
		for (const sl of [.35, .4, .6, 1]) expect(water(sl)).toMatchObject({ wFull: 0, wobMm: .3 + (1.2 - .3) * sl });
		// el rotulador no cambia
		expect(params({ hand: 'marker', sloppy: 0 })).toMatchObject({ wFull: 0, wobMm: .3 });
	});
});
