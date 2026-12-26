// «Tinta viva» on the table (table/tableInk.ts, table/inkSheets.ts): which drawings and layers can walk, how the turn closes and what
// Apple's file says. The pixels need a browser.
import { describe, expect, it } from 'vitest';
import { inkBaseOf } from '../src/components/strata/canvas/livingInk';
import type { DiorProject } from '../src/components/strata/canvas/diorRender';
import { canWalk, channelOf, roomFor, slotOf, splitOf, STILL } from '../src/components/strata/table/inkSplit';
import { LOOP } from '../src/components/strata/table/tableFx';
import { keepSharp, scalesOf } from '../src/components/strata/table/tablePlans';
import { INK_POSES, INK_STEP, inkPose, inkPoseAt, livingInkOf } from '../src/components/strata/table/tableInk';
import { buildUsdz } from '../src/components/strata/table/usdz';
import { FPS, inkKeys } from '../src/components/strata/table/usdzParts';
import { isReceiveLaunch, receiveRoomOf } from '../src/utils/sendDior';
import { newSendRoom } from '../src/utils/sendLink';
import { isSendWindowLaunch } from '../src/utils/sendWindow';
import { isSharedLaunch } from '../src/utils/sharedDior';
import { isTableLaunch } from '../src/utils/tableLaunch';
import type { Layout } from '../src/components/strata/table/tableLayout';
import type { AppState, Point, Shape } from '../src/types/strataTypes';

const line = (y = 0): Point[] => Array.from({ length: 60 }, (_, i) => ({ x: i * 8, y: y + Math.sin(i / 6) * 20 }));
const ink = (more: Partial<Shape> = {}) => ({ id: 'a', type: 'stroke', brushMode: 'ink', brushThickness: 20, color: '#000000', zIndex: 0, points: line(), originalPoints: line(), ...more }) as Shape;
const fill = (more: Partial<Shape> = {}) => ink({ id: 'b', brushMode: 'blob', color: '#FFFFFF', ...more } as Partial<Shape>);
const FLAT = {} as AppState;

it('an address from the trial (v3.53.0), which still says tintamesa=1, opens what it always opened', () => {
	const room = newSendRoom(), at = new URL(`https://x.test/?ver&conexion=recibir&mesa&tintamesa=1#${room}`);
	expect([isReceiveLaunch(at.search), isTableLaunch(at.search)]).toEqual([true, true]);
	expect(receiveRoomOf(at.hash)).toBe(room);
	expect(isSendWindowLaunch('?enviar&tintamesa=1')).toBe(true);
	expect(isSharedLaunch('?ver&compartido&tintamesa=1')).toBe(true);
});

describe('which drawings and layers', () => {
	const project = (on: object) => ({ shapes: [], ...on }) as unknown as DiorProject;
	it('the ink walks with the drawing\'s own strength and mark, on or off in it; one from before the effect, with the usual ones', () => {
		const postProcessing = { livingInk: 2.6, livingInkMark: 0.9 };
		for (const livingInk of [true, false]) expect(livingInkOf(project({ postProcessingEnabled: { livingInk }, postProcessing }))).toEqual({ force: 2.6, mark: 0.9 });
		expect(livingInkOf(project({}))).toEqual({ force: 1.9, mark: 0.65 });
	});

	it('there is a switch only if some visible layer can walk, whatever the drawing has on', () => {
		const of = (shapes: Shape[], more: object = {}) => canWalk(project({ shapes, totalLayers: 2, ...more }));
		const behind = (s: Shape) => ({ ...s, zIndex: 150 }) as Shape, plain = [fill(), fill({ id: 'c' })];
		expect(of([ink(), fill()])).toBe(true);
		expect(of([ink(), fill()], { fxMasterEnabled: false, postProcessingEnabled: { livingInk: false } })).toBe(true);
		expect(of([ink(), ink({ id: 'c', color: '#ff0000' })])).toBe(true);
		for (const still of [[], [fill()], plain]) expect(of(still)).toBe(false);
		// One layer that can is enough, if it is seen.
		expect(of([...plain, behind(ink({ id: 'd' }))])).toBe(true);
		expect(of([...plain, behind(ink({ id: 'd' }))], { hiddenLayers: [1] })).toBe(false);
		// Too thin to be seen walking.
		expect(of([ink({ brushThickness: 0.2 })])).toBe(false);
	});

	it('a layer of one ink over one colour costs what a still one does; without ink, it stays still', () => {
		expect(splitOf(FLAT, [ink(), fill({ isDrawBehind: true })], 0)).toMatchObject({ tints: ['#000000'], under: '#ffffff', cost: 1 });
		expect(splitOf(FLAT, [fill()], 0)).toBeNull();
		// Over several colours, a picture more.
		expect(splitOf(FLAT, [ink(), fill(), fill({ color: '#00ff00' })], 0)).toMatchObject({ under: null, cost: 1.5 });
	});

	it('ink of two colours is parted in two; of more, with a colour gradient, or with another colour painted inside it, the layer is painted whole for each pose', () => {
		const grad = (gradType: string) => ({ layerRenderModes: { 0: 'grad' }, layerGradParams: { 0: { angle: 90, intensity: 0.5, gradType } } }) as unknown as AppState;
		const red = ink({ color: '#ff0000' }), two = splitOf(FLAT, [ink(), red, fill()], 0)!, whole = { tints: [], cost: 3.5 };
		expect(two).toMatchObject({ tints: ['#000000', '#ff0000'], under: '#ffffff', cost: 2 });
		expect(two.front.size).toBe(2);
		expect(splitOf(FLAT, [ink(), red, ink({ color: '#00ff00' })], 0)).toMatchObject(whole);
		expect(splitOf(grad('solid'), [ink()], 0)).toMatchObject(whole);
		expect(splitOf(grad('fade'), [ink()], 0)).toMatchObject({ tints: ['#000000'], cost: 1 });
		expect(splitOf(FLAT, [ink(), fill({ isDrawInside: true })], 0)).toMatchObject(whole);
		// Of the ink's own colour, it is seen on its sheet.
		expect(splitOf(FLAT, [ink(), fill({ isDrawInside: true, color: '#000000' })], 0)).toMatchObject({ tints: ['#000000'], cost: 1 });
	});

	it('the drawing keeps 65 % of its side at least: past that, the layers that take the most stay still', () => {
		const plan = (side: number) => ({ z: 0, x: 0, y: 0, w: side, h: side }), kept = (plans: ReturnType<typeof plan>[], costs: number[]) => {
			const out = keepSharp(plans, costs), usual = scalesOf(plans, plans.map(() => 1));
			expect(scalesOf(plans, out)[0] / usual[0]).toBeGreaterThanOrEqual(0.65);
			return out;
		};
		// One layer alone never fills the budget: it always walks.
		expect(kept([plan(1000)], [3.5])).toEqual([3.5]);
		expect(kept([plan(1000), plan(1000), plan(1000), plan(1000)], [1, 2, 3.5, 1])).toEqual([1, 2, 3.5, 1]);
		const many = kept([plan(1000), plan(1010), ...Array.from({ length: 6 }, () => plan(1000))], Array(8).fill(3.5));
		expect(many[1]).toBe(1);
		expect(many.filter(c => c > 1).length).toBeGreaterThan(1);
	});

	it('a tap of the same ink, which has no length to walk, goes on its sheet and not under it', () => {
		const tap = ink({ originalPoints: [{ x: 0, y: 0 }, { x: 1, y: 0 }] }), split = splitOf(FLAT, [ink(), tap, fill()], 0)!;
		expect(split.bases.has(tap)).toBe(false);
		expect(split.front.has(tap)).toBe(true);
		expect(split.still).toHaveLength(1);
		expect(split.cost).toBe(1);
	});
});

describe('the room of a layer', () => {
	it('holds the ink of a very thick stroke in every pose, and never leaves the frame', () => {
		const thick = ink({ brushThickness: 160 }), split = splitOf(FLAT, [thick], 0)!, living = { force: 3.5, mark: 0.9 };
		const tight = { z: 0, x: 0, y: -20, w: 472, h: 40 }, room = roomFor(tight, split, living, null);
		for (let i = 0; i < INK_POSES; i++) for (const p of inkPose(split.bases.get(thick)!, 0, i, living)) {
			expect(p.x).toBeGreaterThan(room.x); expect(p.x).toBeLessThan(room.x + room.w);
			expect(p.y).toBeGreaterThan(room.y); expect(p.y).toBeLessThan(room.y + room.h);
		}
		expect(roomFor(tight, split, living, { x: 0, y: -20, w: 472, h: 40 })).toEqual(tight);
	});
});

describe('the turn', () => {
	it('closes: from the last pose to the first the ink changes no more than between any other two', () => {
		const base = inkBaseOf(ink())!, living = { force: 2.6, mark: 0.9 };
		const poses = Array.from({ length: INK_POSES }, (_, i) => inkPose(base, 1, i, living));
		const far = (a: Point[], b: Point[]) => a.reduce((s, p, i) => s + Math.hypot(p.x - b[i].x, p.y - b[i].y), 0) / a.length;
		const steps = poses.map((p, i) => far(p, poses[(i + 1) % INK_POSES])), inner = steps.slice(0, -1);
		expect(Math.min(...steps)).toBeGreaterThan(0.1);
		expect(steps.at(-1)!).toBeLessThan(Math.max(...inner) * 1.25);
		expect(steps.at(-1)!).toBeGreaterThan(Math.min(...inner) * 0.75);
		// One turn on, the pose is the first one, point by point.
		expect(far(inkPose(base, 1, INK_POSES, living), poses[0])).toBeLessThan(1e-3);
	});

	it('fits whole in the loop of the file, which opens and closes on the same pose', () => {
		expect(LOOP / INK_STEP % INK_POSES).toBeCloseTo(0, 9);
		expect(INK_STEP * FPS).toBeCloseTo(Math.round(INK_STEP * FPS), 9);
		expect([0, LOOP - 0.001, LOOP, LOOP + 0.001].map(inkPoseAt)).toEqual([0, 0, 0, 0]);
	});

	it('in Apple\'s file there is always a whole pose in its place, and none is seen half its size', () => {
		const tuple = (v: string) => v.slice(1, -1).split(',').map(Number);
		const between = (keys: [number, string][], t: number) => {
			const i = Math.max(1, keys.findIndex(k => k[0] >= t - 1e-9)), [a, b] = [keys[i - 1], keys[i]], q = b[0] === a[0] ? 1 : Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
			return tuple(a[1]).map((v, k) => v + (tuple(b[1])[k] - v) * q);
		};
		const keys = Array.from({ length: INK_POSES }, (_, i) => inkKeys(i));
		for (const { at, size } of keys) for (const k of [at, size]) {
			expect(k[0][0]).toBe(0); expect(k.at(-1)![0]).toBe(LOOP); expect(k.at(-1)![1]).toBe(k[0][1]);
			for (let i = 1; i < k.length; i++) expect(k[i][0]).toBeGreaterThan(k[i - 1][0]);
		}
		for (let f = 0; f <= LOOP * FPS; f += 0.25) {
			const t = f / FPS, seen = keys.map(k => ({ y: between(k.at, t)[1], s: between(k.size, t)[0] }));
			const whole = seen.filter(p => p.s > 0.999 && Math.abs(p.y) < 1e-6).length;
			expect(whole, `frame ${f}`).toBeGreaterThanOrEqual(1);
			expect(whole, `frame ${f}`).toBeLessThanOrEqual(2);
			for (const p of seen) if (p.s > 0.001 && p.s < 0.999) expect(Math.abs(p.y), `frame ${f}`).toBeGreaterThan(1);
		}
	});
});

describe('Apple\'s file', () => {
	const LAYOUT: Layout = { width: 0.4, height: 0.3, depth: 0.2, foot: 0.1, planes: [{ layer: 0, cx: 0, cy: 0.15, z: 0, w: 0.4, h: 0.3 }] };
	const PLAIN = { wiggle: false, motes: [], buttons: false, opensAt: 1, marks: false, stamp: null, shadow: null, layerIndex: (i: number) => i };
	const text = async (files: Parameters<typeof buildUsdz>[0]) => new TextDecoder().decode(await (await buildUsdz(files, LAYOUT, PLAIN)).arrayBuffer());
	const pic = () => new Blob([new Uint8Array(8)]);

	it('each pose reads its own channel, over what stays still, and moves with the wiggle', async () => {
		const usda = await text([{ color: [250, 250, 250], alpha: null, dirt: [], ink: { packs: [pic(), pic()], tints: [[0, 0, 0]] } }]);
		expect(usda.match(/def Xform "Tinta\d"/g)).toHaveLength(INK_POSES);
		expect(usda.indexOf('def Xform "Wiggle"')).toBeLessThan(usda.indexOf('def Xform "Tinta0"'));
		for (let i = 0; i <= INK_POSES; i++) {
			const { pack, channel } = channelOf(i), of = usda.slice(usda.indexOf(i < INK_POSES ? `def Material "Tinta0_${i}"` : 'def Material "M0"'));
			expect(of.slice(0, of.indexOf('float outputs:') + 16)).toContain(`tinta0_${pack}.png`);
			expect(of.slice(of.indexOf('float outputs:'))).toMatch(new RegExp(`^float outputs:${'rgb'[channel]}\\b`));
		}
		expect(usda).not.toContain('texturas/color0.jpg');
	});

	it('a second ink goes over the first, each pose of it in its own channel', async () => {
		const usda = await text([{ color: null, alpha: null, dirt: [], ink: { packs: [pic(), pic(), pic(), pic()], tints: [[0, 0, 0], [255, 0, 0]] } }]);
		expect(usda.match(/def Xform "Encima"/g)).toHaveLength(INK_POSES);
		const seen = [STILL, ...[0, 1].flatMap(i => Array.from({ length: INK_POSES }, (_, pose) => slotOf(i, pose)))];
		expect(new Set(seen).size).toBe(11);
		for (let pose = 0; pose < INK_POSES; pose++) {
			const { pack, channel } = channelOf(slotOf(1, pose)), of = usda.slice(usda.indexOf(`def Material "Tinta0_${pose}_1"`));
			expect(of.slice(0, of.indexOf('float outputs:') + 16)).toContain(`tinta0_${pack}.png`);
			expect(of.slice(of.indexOf('float outputs:'))).toMatch(new RegExp(`^float outputs:${'rgb'[channel]}\\b`));
		}
	});

	it('a layer painted whole has a colour picture to each pose', async () => {
		const usda = await text([{ color: null, alpha: null, dirt: [], ink: { packs: [pic(), pic()], tints: [], colors: Array.from({ length: INK_POSES }, pic) } }]);
		for (let pose = 0; pose < INK_POSES; pose++) {
			const of = usda.slice(usda.indexOf(`def Material "Tinta0_${pose}"`));
			expect(of.slice(0, of.indexOf('float outputs:'))).toContain(`tinta0_color${pose}.jpg`);
		}
		expect(usda).not.toContain('def Xform "Encima"');
	});

	it('a still layer has none of it', async () => {
		const usda = await text([{ color: pic(), alpha: pic(), dirt: [] }]);
		expect(usda).not.toContain('Tinta0');
		expect(usda).not.toContain('def Xform "Wiggle"');
	});
});
