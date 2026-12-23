// v3.32.7: over the editor, the diorama viewer shows the drawing that is open and no other (utils/viewerOpen.ts). A .dior
// that arrives while it is up opens in the editor and the viewer opens again on it.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { initialState } from '../src/constants/initialState';
import type { AppState, Shape } from '../src/types/strataTypes';

// The hook read outside a component: what a render would see now.
vi.mock('react', () => ({ useSyncExternalStore: (_: unknown, get: () => unknown) => get() }));
const { canShowDiorama, isViewerOpen, setViewerOpen, showDrawingInViewer, useViewer: viewer } = await import('../src/utils/viewerOpen');

const drawing = (name: string, over: Partial<AppState> = {}): AppState =>
	({ ...initialState, projectName: name, shapes: [{ id: name, zIndex: -150, type: 'path', points: [] } as unknown as Shape], ...over });

afterEach(() => setViewerOpen(false));

describe('the viewer over the editor', () => {
	it('shows the drawing open in the editor', () => {
		showDrawingInViewer(drawing('mine'));
		expect(viewer()).toMatchObject({ open: true, address: null, project: { projectName: 'mine' } });
	});

	it('another drawing while it is up is a new opening: the screen starts over with it', () => {
		showDrawingInViewer(drawing('mine'));
		const before = viewer().times;
		showDrawingInViewer(drawing('other'));
		expect(viewer().times).toBeGreaterThan(before);
		expect(viewer().project).toMatchObject({ projectName: 'other' });
	});

	it('a drawing with nothing to look into closes it: the editor shows what was opened', () => {
		for (const over of [{ shapes: [] }, { hiddenLayers: [1] }, { isAnimationMode: true }] as Partial<AppState>[]) {
			showDrawingInViewer(drawing('mine'));
			expect(canShowDiorama(drawing('other', over))).toBe(false);
			showDrawingInViewer(drawing('other', over));
			expect(isViewerOpen()).toBe(false);
		}
	});
});
