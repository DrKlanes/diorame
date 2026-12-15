import React, { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useStrata } from '../StrataContext';
import { T, TYPE, Z_INDEX } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { VIEWER_GUIDE_SCREENS, VIEWER_PARALLAX } from '../../../constants/viewerParallax';
import { restCameraZ, viewerGuide, type ParallaxBox } from '../../../utils/parallaxFrame';

/**
 * «Guía del visor» (v3.31.21, DRAW): over the Formato frame, what the diorama viewer shows of the ACTIVE layer when it
 * opens on that frame — a phone held upright and a tablet on its side — and, dashed, how far that layer must be drawn
 * for a full tilt not to show its edge. It changes with the layer: a near layer is seen larger, so less of it fits.
 * Same maths as the viewer (utils/parallaxFrame.ts). DOM lines over the canvas, no pointer events: the render is not touched.
 */
export function ViewerGuideOverlay({ dark }: { dark: boolean }) {
	const { state } = useStrata();
	const { t } = useTranslation();
	const { shapes, hiddenLayers, locked3DLayers, currentLayerIndex: active, format, pointOfInterest: poi } = state;

	// The layers the viewer will draw (visible, with ink), plus the one being drawn on.
	const layers = useMemo(() => {
		const inked = new Set<number>([active]);
		for (const s of shapes) inked.add(Math.round(Math.abs(s.zIndex / BASE_DEPTH_STEP)));
		return [...inked].filter(i => i === active || !hiddenLayers.includes(i)).map(index => ({ index, locked: locked3DLayers.includes(index) }));
	}, [shapes, hiddenLayers, locked3DLayers, active]);

	const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-drawing-canvas]');
	if (!format || !canvas || state.mode !== 'drawing' || state.isAnimationMode) return null;

	const optics = {
		focalLength: state.focalLength, viewZoomOffset: state.viewZoomOffset, layerSpacingFactor: state.layerSpacingFactor,
		cameraZ: restCameraZ(state.totalLayers, poi ? poi.z : null),
	};
	const centre = poi ? { x: poi.x, y: poi.y } : { x: 0, y: 0 };
	const guide = (aspect: number) => viewerGuide(format.rect, centre, optics, layers, active, aspect, VIEWER_PARALLAX.amplitude, VIEWER_PARALLAX.convergence);
	const phone = guide(VIEWER_GUIDE_SCREENS.phone), tablet = guide(VIEWER_GUIDE_SCREENS.tablet);
	if (!phone || !tablet) return null;

	// The active layer's plane has scale 1 in DRAW: screen = canvas centre + world · zoom + pan (as drawFormatFrame).
	const cr = canvas.getBoundingClientRect();
	const zoom = state.drawingZoom || 1, pan = state.drawingPan || { x: 0, y: 0 };
	const px = (b: ParallaxBox, grow = 0): React.CSSProperties => ({
		position: 'absolute', boxSizing: 'border-box',
		left: cr.width / 2 + (b.x - grow) * zoom + pan.x, top: cr.height / 2 + (b.y - grow) * zoom + pan.y,
		width: (b.w + grow * 2) * zoom, height: (b.h + grow * 2) * zoom,
	});
	const margin = Math.max(phone.margin, tablet.margin);
	const both: ParallaxBox = {
		x: Math.min(phone.window.x, tablet.window.x), y: Math.min(phone.window.y, tablet.window.y),
		w: Math.max(phone.window.w, tablet.window.w), h: Math.max(phone.window.h, tablet.window.h),
	};
	const line = dark ? 'rgba(255, 255, 255, 0.85)' : T.purple;
	const tag: React.CSSProperties = {
		position: 'absolute', padding: '1px 5px', whiteSpace: 'nowrap', borderRadius: 3,
		fontFamily: TYPE.numericValue.family, fontSize: 10, fontWeight: 600, lineHeight: 1.4,
		color: dark ? '#111111' : '#ffffff', background: line,
	};

	return createPortal(
		<div aria-hidden style={{ position: 'fixed', left: cr.left, top: cr.top, width: cr.width, height: cr.height, overflow: 'hidden', pointerEvents: 'none', zIndex: Z_INDEX.viewerGuide }}>
			{/* The plane that stays still (or a drawing of one layer) needs none */}
			{margin * zoom >= 1 && (
				<div style={{ ...px(both, margin), border: `1px dashed ${line}`, opacity: 0.75 }}>
					<span style={{ ...tag, right: -1, bottom: -1 }}>{t('viewport.viewerGuide.margin')}</span>
				</div>
			)}
			<div style={{ ...px(tablet.window), border: `1px solid ${line}`, opacity: 0.7 }}>
				<span style={{ ...tag, right: -1, top: -1 }}>{t('viewport.viewerGuide.tablet')}</span>
			</div>
			<div style={{ ...px(phone.window), border: `1.5px solid ${line}` }}>
				<span style={{ ...tag, left: -1, top: -1 }}>{t('viewport.viewerGuide.phone')}</span>
			</div>
		</div>,
		document.body,
	);
}
