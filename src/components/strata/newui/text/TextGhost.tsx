// The text being written, where it will stay and as it will be: painted by the same function that paints it once it is there
// (canvas/renderTextShape.ts), on a canvas of its own over the drawing. The drawing itself does not know of it until «Listo».
import { useLayoutEffect, useRef, useState, useEffect } from 'react';
import { BASE_DEPTH_STEP } from '../../../../constants/layers';
import type { Shape } from '../../../../types/strataTypes';
import { pxPerWorldOf } from '../../../../utils/strokeSmoothing';
import { projectorOf } from '../../canvas/layerProjector';
import { layerLight } from '../../canvas/light';
import { renderTextShape } from '../../canvas/renderTextShape';
import { useStrataLive } from '../../StrataContext';
import { USUAL } from './size';

export function TextGhost() {
	const { state } = useStrataLive();
	const ref = useRef<HTMLCanvasElement>(null);
	const [arrived, again] = useState(0);
	const { textSession: text, currentLayerIndex, drawingPan, layerRenderModes, layerGradParams, shapes } = state;
	const color = state.palette[state.currentColorIndex], z = currentLayerIndex * -BASE_DEPTH_STEP, scale = pxPerWorldOf(state, z);

	// Its font may still be on the way, or the window change.
	useEffect(() => {
		const repaint = () => again(n => n + 1);
		document.fonts?.addEventListener?.('loadingdone', repaint);
		window.addEventListener('resize', repaint);
		return () => { document.fonts?.removeEventListener?.('loadingdone', repaint); window.removeEventListener('resize', repaint); };
	}, []);

	useLayoutEffect(() => {
		const canvas = ref.current!, paper = document.querySelector('[data-drawing-canvas]')?.getBoundingClientRect();
		if (!paper) return;
		const D = Math.min(2, window.devicePixelRatio || 1), W = Math.round(paper.width * D), H = Math.round(paper.height * D);
		if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
		Object.assign(canvas.style, { left: `${paper.left}px`, top: `${paper.top}px`, width: `${paper.width}px`, height: `${paper.height}px` });
		const g = canvas.getContext('2d')!;
		g.setTransform(1, 0, 0, 1, 0, 0);
		g.clearRect(0, 0, W, H);
		if (!text.content) return;
		const at = { x: text.x, y: text.y };
		const shape: Shape = { id: 'ghost', type: 'text', points: [at], color, zIndex: z, text: text.content, font: text.font, align: text.align, fontSize: text.fontSize ?? USUAL, rotation: 0, isDrawInside: false, isDrawBehind: false };
		const project = { ...projectorOf((x, y, out) => { Object.assign(out, { x: (paper.width / 2 + x * scale + drawingPan.x) * D, y: (paper.height / 2 + y * scale + drawingPan.y) * D, scale: scale * D, opacity: 1 }); }), isStraight: true };
		// Over the whole layer, the light is the one there is: the first text of all brings its own.
		const grad = layerRenderModes[currentLayerIndex] === 'grad' ? layerGradParams[currentLayerIndex] : undefined;
		const light = grad?.whole ? layerLight(shapes.filter(s => s.zIndex === z), grad, project) ?? layerLight([shape], grad, project) : null;
		renderTextShape(g, shape, at, project.point, 0, 0, { layerRenderModes, layerGradParams, light });
	}, [arrived, text, color, z, scale, drawingPan, currentLayerIndex, layerRenderModes, layerGradParams, shapes]);

	return <canvas ref={ref} className="nu-ghost" aria-hidden="true" />;
}
