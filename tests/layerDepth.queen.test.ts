// «Espacio» · the queen test, in numbers (docs/espacio.md, contract 5). Two layers at depth positions 0 and 9 must be
// the same scene as those two layers with eight empty ones between them: the same camera in every preset with a 3D
// camera, the same depth for each layer, the same plane in focus and the same reference plane. The pixels are the
// harness's (tools/draw-stress/harness/espacio.js, `__espacioQueen()`, in a browser); this runs in every `npm test`.
import { describe, it, expect } from 'vitest';
import { computeCinematicTick, CINEMATIC_DEPTH_MULTIPLIER, type OrbitState } from '../src/components/strata/canvas/cinematicCamera';
import { referencePlaneZ } from '../src/components/strata/canvas/unprojectPoint';
import { depthSpan, depthZ, positionOf, type LayerPositions } from '../src/utils/layerDepth';
import { BASE_DEPTH_STEP } from '../src/constants/layers';
import type { Waypoint } from '../src/types/strataTypes';

const PRESETS = ['forward', 'spiral', 'yoyo', 'pulse', 'twist', 'arc', 'crane', 'truck', 'orbit', 'zoom', 'storytelling'] as const;
const TIMES = [0, 3.7, 12.3, 41, 173.5];
const M = CINEMATIC_DEPTH_MULTIPLIER;

type Scene = { positions: LayerPositions; totalLayers: number; front: number };
/** A: two layers, the front one moved to position 9. B: ten layers, the same two on layers 0 and 9. */
const A: Scene = { positions: [0, 9], totalLayers: 2, front: 1 };
const B: Scene = { positions: null, totalLayers: 10, front: 9 };

/** What StrataCanvas's effect makes of a back and a front layer with content. */
const waypoints = (s: Scene): Waypoint[] => [
	{ x: 40, y: -25, z: depthZ(s.positions, 0) * M, layerIndex: 0, radius: 310 },
	{ x: -120, y: 60, z: depthZ(s.positions, s.front * -BASE_DEPTH_STEP) * M, layerIndex: s.front, radius: 180 },
];
const orbit = (): OrbitState => ({ azimuth: 0.35, elevation: 0.2, targetAzimuth: 0.6, targetElevation: -0.1, panOffsetX: 40, panOffsetY: -25 });

/** The tick with the arguments renderFrame and the video export give it. `poiOnFront`: a point of interest on the front layer. */
const tick = (s: Scene, type: string, t: number, poiOnFront: boolean, spacing = 1, cameraZ = 500) => {
	const span = depthSpan(s.positions, s.totalLayers);
	const centerZ = poiOnFront ? depthZ(s.positions, s.front * -BASE_DEPTH_STEP) * M : ((span - 1) / 2) * -BASE_DEPTH_STEP * M;
	return computeCinematicTick(0.016, 1766500000000, t, t, 1, type, { x: 0, y: 0, z: cameraZ, rotation: 0 }, span, false, 'low',
		poiOnFront ? 60 : 0, poiOnFront ? -40 : 0, centerZ, orbit(), waypoints(s), 800, 0, spacing, 1024);
};

describe('«Espacio» · prueba reina: 2 capas en 0 y 9 = esas 2 capas con 8 vacías en medio', () => {
	it('cada capa está a la misma profundidad', () => {
		// + 0: layer 0 is −0 in layer space (0 × −150), as its zIndex is.
		expect(depthZ(A.positions, 0) + 0).toBe(depthZ(B.positions, 0) + 0);
		expect(depthZ(A.positions, A.front * -BASE_DEPTH_STEP)).toBe(depthZ(B.positions, B.front * -BASE_DEPTH_STEP));
		expect(depthZ(A.positions, -BASE_DEPTH_STEP)).toBe(-1350);
	});

	it('el recorrido de las cámaras es igual de hondo, con el mismo centro', () => {
		expect(depthSpan(A.positions, A.totalLayers)).toBe(depthSpan(B.positions, B.totalLayers));
		expect(depthSpan(A.positions, A.totalLayers)).toBe(10);
	});

	it.each(PRESETS.flatMap(p => [[p, false], [p, true]] as [string, boolean][]))('la cámara de «%s» es la misma, número a número (punto de interés: %s)', (type, poi) => {
		for (const t of TIMES) for (const spacing of [1, 0.4, 2.2]) {
			const a = tick(A, type, t, poi, spacing), b = tick(B, type, t, poi, spacing);
			expect(a.newCamera).toEqual(b.newCamera);
			expect(a.newShake).toEqual(b.newShake);
			// Narrativa's focus pull: an index between the two layers in A, the layer that stands at that depth in B.
			if (a.focusLayerIndex === null) expect(b.focusLayerIndex).toBeNull();
			else expect(positionOf(A.positions, a.focusLayerIndex)).toBeCloseTo(b.focusLayerIndex!, 9);
		}
	});

	it('la autocomprobación: sin posiciones, o con la de delante en 8,9, la cámara NO es la misma', () => {
		// Los que giran alrededor del centro de la escena o pasan por sus capas lo notan en cualquier momento.
		const READ_THE_CENTRE = ['yoyo', 'arc', 'crane', 'truck', 'orbit', 'zoom', 'storytelling'];
		for (const other of [{ ...A, positions: null }, { ...A, positions: [0, 8.9] }] as Scene[]) {
			const differ = PRESETS.filter(type => JSON.stringify(tick(other, type, 12.3, false).newCamera) !== JSON.stringify(tick(B, type, 12.3, false).newCamera));
			expect(differ).toEqual(READ_THE_CENTRE);
		}
	});

	it('los que avanzan en línea recta dan la vuelta en el mismo fondo', () => {
		// Adelante, Espiral, Pulso y Giro vuelven al principio 1000 por detrás del fondo: −5500 con diez pasos de hondo.
		for (const type of ['forward', 'spiral', 'pulse', 'twist']) {
			for (const z of [-3000, -5400, -5600]) {
				expect(tick(A, type, 12.3, false, 1, z).newCamera).toEqual(tick(B, type, 12.3, false, 1, z).newCamera);
			}
			expect(tick(A, type, 12.3, false, 1, -3000).newCamera.z).not.toBe(500);
			expect(tick(A, type, 12.3, false, 1, -5600).newCamera.z).toBe(500);
			// La autocomprobación: dos capas sin posiciones dan la vuelta mucho antes (−1900).
			expect(tick({ ...A, positions: null }, type, 12.3, false, 1, -3000).newCamera.z).toBe(500);
		}
	});

	it('un punto de interés acompaña a su capa: guardado en la capa de delante, está donde está ella', () => {
		// En el archivo va en unidades de capa (índice × −150); la profundidad sale de la posición al leerlo.
		expect(depthZ(A.positions, A.front * -BASE_DEPTH_STEP)).toBe(-1350);
		expect(depthZ([0, 4.5], -BASE_DEPTH_STEP)).toBe(-675);
		// A medio camino entre las dos capas: a medio camino entre sus posiciones.
		expect(depthZ(A.positions, -75)).toBe(-675);
	});

	it('el plano de referencia del encuadre cae en la misma profundidad', () => {
		const both = () => true;
		const a = referencePlaneZ(A.totalLayers, both, BASE_DEPTH_STEP, A.positions);
		const b = referencePlaneZ(B.totalLayers, i => i === 0 || i === 9, BASE_DEPTH_STEP, B.positions);
		expect(depthZ(A.positions, a)).toBe(depthZ(B.positions, b));
		// Nada dibujado: el centro de la escena, también el mismo.
		const none = () => false;
		expect(depthZ(A.positions, referencePlaneZ(A.totalLayers, none, BASE_DEPTH_STEP, A.positions)))
			.toBe(depthZ(B.positions, referencePlaneZ(B.totalLayers, none, BASE_DEPTH_STEP, B.positions)));
	});

	it('sin ninguna capa movida, el plano de referencia es el de siempre', () => {
		for (const n of [1, 2, 5, 10]) for (const has of [() => true, () => false, (i: number) => i === 1 || i === 3]) {
			expect(referencePlaneZ(n, has, BASE_DEPTH_STEP, null)).toBe(referencePlaneZ(n, has, BASE_DEPTH_STEP));
		}
	});
});
