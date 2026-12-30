import { useEffect, useLayoutEffect, useRef } from 'react';
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { useLayerFlash } from '../../../hooks/useLayerFlash';
import type { AppState } from '../../../types/strataTypes';
import { endLayerFlash } from '../../../utils/layerFlash';
import { scenePlaneScale } from '../../../utils/scenePlane';
import { GIZMO_BLUE } from '../canvas/drawGizmo';
import { drawnLook } from '../canvas/drawnLook';
import { paintLayerInk } from '../canvas/layerInk';

const OUTLINE = 2.5; // px
const FILL = 0.35;

/**
 * The layer just chosen by touching it, lit on the canvas: the outline of its own drawing and a veil of colour over it, which
 * fade (`di-layer-flash`, globals.css; with less motion asked for, they only go). A canvas of its own over the drawing: the
 * render loop and the drawing know nothing of it.
 */
export function LayerFlash({ state }: { state: AppState }) {
	const flash = useLayerFlash();
	const ref = useRef<HTMLCanvasElement>(null);
	const { drawingZoom, drawingPan, shapes } = state;
	const isLit = !!flash?.onCanvas && flash.layer === state.currentLayerIndex && state.mode === 'drawing';

	useLayoutEffect(() => {
		const canvas = ref.current, ctx = canvas?.getContext('2d');
		if (!flash || !canvas || !ctx) return;
		// One px per CSS px, also on a retina screen: at two, WebKit took half a second on a heavy drawing.
		const w = canvas.clientWidth, h = canvas.clientHeight;
		const ink = document.createElement('canvas');
		canvas.width = ink.width = w;
		canvas.height = ink.height = h;
		const inkCtx = ink.getContext('2d');
		if (!inkCtx) return;
		const z = flash.layer * -BASE_DEPTH_STEP, k = drawingZoom * scenePlaneScale(state, z);
		paintLayerInk(inkCtx, shapes.filter(s => s.zIndex === z), state, -(w / 2 + drawingPan.x) / k, -(h / 2 + drawingPan.y) / k, k);
		inkCtx.globalCompositeOperation = 'source-in';
		const allIn = (color: string) => { inkCtx.fillStyle = color; inkCtx.fillRect(0, 0, w, h); };
		// Like the Move box: the outline and the box say the same layer.
		const look = drawnLook()?.light();
		for (const [px, color] of look?.lines ?? [[OUTLINE, GIZMO_BLUE] as const]) {
			allIn(color);
			for (let i = 0; i < 8; i++) ctx.drawImage(ink, Math.cos(i * Math.PI / 4) * px, Math.sin(i * Math.PI / 4) * px);
		}
		ctx.globalCompositeOperation = 'destination-out';
		ctx.drawImage(ink, 0, 0);
		ctx.globalCompositeOperation = 'source-over';
		if (look) allIn(look.veil); else ctx.globalAlpha = FILL;
		ctx.drawImage(ink, 0, 0);
		// Given back at once: a few taps in a row would pile up canvases that iPadOS counts until it collects them.
		ink.width = ink.height = 0;
		return () => { canvas.width = canvas.height = 0; };
	// eslint-disable-next-line react-hooks/exhaustive-deps -- painted once, as the layer was when it lit
	}, [flash, isLit]);

	// It is a picture of one view of one drawing: when either changes, it goes.
	useEffect(() => endLayerFlash, [drawingZoom, drawingPan, shapes]);

	return isLit ? <canvas key={flash.id} ref={ref} aria-hidden data-layer-flash className="di-layer-flash absolute inset-0 w-full h-full pointer-events-none" /> : null;
}
