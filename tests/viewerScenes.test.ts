import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { EXAMPLE_SCENE, VIEWER_SCENES, viewerSceneOf } from '../src/constants/viewerScenes';

// The scenes the diorama viewer opens by name, ?ver=<name> (v3.31.30).
describe('the scene a viewer address asks for', () => {
	it('?ver=1, an empty value and an unknown name open the example', () => {
		for (const search of ['?ver=1', '?ver', '?ver=', '?ver=no-such-scene', '?ver=__proto__', '?ver=constructor']) expect(viewerSceneOf(search)).toBe(EXAMPLE_SCENE);
	});

	it('a name opens its scene, whatever its case', () => {
		expect(viewerSceneOf('?ver=diorama-3d')).toBe(VIEWER_SCENES['diorama-3d']);
		expect(viewerSceneOf('?ver=Diorama-3D')).toBe(VIEWER_SCENES['diorama-3d']);
	});

	it('every scene has its file in public/', () => {
		for (const scene of [EXAMPLE_SCENE, ...Object.values(VIEWER_SCENES)]) expect(existsSync(`public${scene.url}`), scene.url).toBe(true);
	});
});
