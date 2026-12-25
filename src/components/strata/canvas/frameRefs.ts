import type { RenderContext } from './renderContext';

/** What the render keeps from one frame to the next: the camera and its clocks, what the last frame was drawn with, and its canvases. */
export type FrameRefs = Pick<RenderContext,
	| 'cameraRef' | 'storyFocusRef' | 'lastShakeRef' | 'drawnFrameRef' | 'transformHandlesRef'
	| 'lastRenderTimeRef' | 'accumulatedTimeRef' | 'accumulatedHandheldTimeRef' | 'lastTimeRef' | 'wiggleFrameRef'
	| 'offscreenCanvasRef' | 'helperCanvasRef' | 'compositionCanvasRef' | 'pixelCanvasRef' | 'tempCanvasRef' | 'noiseCanvasRef' | 'shapePatternRef'>;

/** renderFrame writes them; whoever else reads one (a gesture, an export) finds what is on screen. None is React state: a frame must not cause a render. */
export const createFrameRefs = (): FrameRefs => ({
	cameraRef: { current: { x: 0, y: 0, z: 0, rotation: 0 } },
	// Narrativa: the layer the tour is on (fractional), for the DoF lock to follow. null in every other preset.
	storyFocusRef: { current: null },
	lastShakeRef: { current: { x: 0, y: 0, z: 0 } },
	// The optics of the last frame drawn, stamped by renderFrame halfway through it: CINEMA's double click undoes exactly the frame on screen.
	drawnFrameRef: { current: null },
	transformHandlesRef: { current: null },

	lastRenderTimeRef: { current: 0 },
	accumulatedTimeRef: { current: 0 },
	accumulatedHandheldTimeRef: { current: 0 },
	lastTimeRef: { current: Date.now() },
	wiggleFrameRef: { current: 0 },

	// Reused by every frame: sized by frameBuffers.ts.
	offscreenCanvasRef: { current: null },
	helperCanvasRef: { current: null },
	compositionCanvasRef: { current: null },
	pixelCanvasRef: { current: null },
	tempCanvasRef: { current: null },
	noiseCanvasRef: { current: null },
	shapePatternRef: { current: null },
});
