import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { EXAMPLE_SCENE, VIEWER_SCENES, viewerSceneNameOf, viewerSceneOf } from '../src/constants/viewerScenes';

// The scenes the diorama viewer opens by name, ?ver=<name> (v3.31.30).
describe('the scene a viewer address asks for', () => {
	it('?ver=1, an empty value and an unknown name open the example', () => {
		for (const search of ['?ver=1', '?ver', '?ver=', '?ver=no-such-scene', '?ver=__proto__', '?ver=constructor']) expect(viewerSceneOf(search)).toBe(EXAMPLE_SCENE);
	});

	it('a name opens its scene, whatever its case', () => {
		expect(viewerSceneOf('?ver=diorama-3d')).toBe(VIEWER_SCENES['diorama-3d']);
		expect(viewerSceneOf('?ver=Diorama-3D')).toBe(VIEWER_SCENES['diorama-3d']);
		expect(viewerSceneOf('?ver=nazgul')).toBe(VIEWER_SCENES.nazgul);
		expect(viewerSceneOf('?ver=Verbena')).toBe(VIEWER_SCENES.verbena);
		expect(viewerSceneOf('?ver=Noel')).toBe(VIEWER_SCENES.noel);
	});

	it('london has a framing for each way of holding the screen', () => {
		expect(viewerSceneOf('?ver=London&mesa')).toBe(VIEWER_SCENES.london);
		expect(Object.keys(VIEWER_SCENES.london.opens!)).toEqual(['landscape', 'portrait']);
	});

	it('the name that is counted is a known scene or nothing: never what the address says', () => {
		expect(viewerSceneNameOf('?ver=Diorama-3D')).toBe('diorama-3d');
		for (const search of ['?ver=1', '?ver=someones-file-name', '?ver=__proto__', '']) expect(viewerSceneNameOf(search)).toBeNull();
	});

	it('noel opens with the lens and the framing it was sent with', () => {
		const { look } = VIEWER_SCENES.noel;
		expect(look?.focalMm).toBe(399);
		expect(look?.framing).toMatchObject({ zoom: expect.any(Number), x: expect.any(Number), y: expect.any(Number), screen: expect.any(Number), ink: expect.any(Number) });
	});

	it('every scene has its file in public/', () => {
		for (const scene of [EXAMPLE_SCENE, ...Object.values(VIEWER_SCENES)]) expect(existsSync(`public${scene.url}`), scene.url).toBe(true);
	});
});
