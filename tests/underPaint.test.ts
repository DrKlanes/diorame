import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LiveLayer } from '../src/components/strata/canvas/underLine';
import type { Shape } from '../src/types/strataTypes';
import { base } from './helpers/fixtures';

// «Bajo la línea», painted (canvas/underPaint.ts): the canvases it takes are given back when one stops drawing, whatever the layer was like.
// What the stroke touches is read from pixels: here it is told.
vi.mock('../src/components/strata/canvas/underTouch', () => ({ colours: new Set<string>(), touchesOf: () => [{ fill: 'fill' }] }));

type Canvas = { width: number; height: number };
let made: Canvas[] = [];
const context = (canvas: Canvas) => ({ canvas, drawImage: () => {}, clearRect: () => {}, fillRect: () => {} }) as unknown as CanvasRenderingContext2D;
beforeEach(() => {
	made = [];
	vi.useFakeTimers();
	vi.stubGlobal('document', { createElement: () => { const c = { width: 300, height: 150, getContext: () => context(c) }; made.push(c); return c; } });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const shape = (id: string, more: Partial<Shape> = {}): Shape => ({ id, color: '#000000', zIndex: 0, points: [{ x: 0, y: 0 }, { x: 9, y: 0 }, { x: 9, y: 9 }], t: 1, ...more });
const layers: [string, Shape[]][] = [
	['a layer', [shape('fill'), shape('line', { originalPoints: [{ x: 0, y: 0 }] })]],
	['a merged layer', [shape('fill', { group: ['g'] }), shape('line', { group: ['g'], originalPoints: [{ x: 0, y: 0 }] })]],
];
describe('the canvases of «Bajo la línea»', () => {
	it.each(layers)('are given back once nothing is drawn: %s', async (_, shapes) => {
		vi.resetModules();
		const { UNDER_LINE } = await import('../src/components/strata/canvas/underPaint');
		const project = { point: (x: number, y: number) => ({ x, y }), scale: 1, opacity: 1 } as unknown as LiveLayer['project'];
		const layer: LiveLayer = { shapes, state: { ...base(), shapes, isDrawInside: true }, z: 0, points: [{ x: 1, y: 1 }], project, paint: () => {}, stroke: () => {} };
		expect(UNDER_LINE.paint(context({ width: 800, height: 600 }), layer)).toBe(true);
		expect(made.some(c => c.width === 800)).toBe(true);
		vi.advanceTimersByTime(10_000);
		expect(made.map(c => c.width * c.height)).toEqual(made.map(() => 0));
	});
});
