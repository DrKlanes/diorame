import { useEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import { toast } from 'sonner';
import type { FrameRefs } from '../components/strata/canvas/frameRefs';
import { advanceCinema } from '../components/strata/canvas/cinemaTick';
import { createGateBackdrop, snapshotOf, type Snapshot } from '../components/strata/canvas/gateBackdrop';
import { createIdleGuard, renderStats } from '../components/strata/canvas/idleGuard';
import { liveCanvas, MovingPictures } from '../components/strata/canvas/movingPictures';
import type { RenderContext } from '../components/strata/canvas/renderContext';
import { renderFrame } from '../components/strata/canvas/renderPipeline';
import { createSettleFade } from '../components/strata/canvas/settleFade';
import type { Particle } from '../components/strata/canvas/renderParticles';
import { useTranslation } from '../i18n';
import type { AppState } from '../types/strataTypes';
import type { CanvasTextures } from './useCanvasTextures';
import type { GestureRefs } from './useGestureRefs';
import type { SceneIndex } from './useSceneIndex';

/**
 * The live canvas: one animation frame after another, renderFrame with what the refs hold at that moment. It owns the 2D
 * context, when to paint and when not (canvas/idleGuard.ts) and what is seen outside the Formato gate (canvas/gateBackdrop.ts).
 * Everything it reads is a ref, so it is mounted once and never restarts.
 */
export function useRenderLoop({ canvasRef, containerRef, backdropRef, gizmoButtonsRef, stateRef, scene, textures, particlesRef, poiMarkerSetAtRef, frame, gestures, getActiveZ }: {
	canvasRef: RefObject<HTMLCanvasElement>;
	containerRef: RefObject<HTMLDivElement>;
	backdropRef: RefObject<HTMLCanvasElement>;
	gizmoButtonsRef: RefObject<HTMLDivElement>;
	stateRef: MutableRefObject<AppState>;
	scene: SceneIndex;
	textures: CanvasTextures;
	particlesRef: MutableRefObject<Particle[]>;
	poiMarkerSetAtRef: MutableRefObject<number>;
	frame: FrameRefs;
	gestures: Pick<GestureRefs, 'isDrawingRef' | 'currentPointsRef' | 'quickShapeRef' | 'transformRef' | 'orbitRef'>;
	getActiveZ: (layerIndex: number) => number;
}): void {
	const { t } = useTranslation();
	// For the listeners below: a language change must not restart the loop.
	const tRef = useRef(t);
	tRef.current = t;

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext('2d', { alpha: false });
		if (!ctx) return;

		const idle = createIdleGuard();
		const backdrop = createGateBackdrop();
		const pictures = new MovingPictures();
		const fade = createSettleFade();
		// What the frame on screen was painted from, when it is made of pictures; null when it is made of strokes.
		let soft: Snapshot & { state: AppState } | null = null;
		// A repaint asked for while the dissolve had the canvas: something may have arrived (a texture, a font).
		let isOwed = false;

		let contextLossCount = 0;
		const handleContextLost = (e: Event) => {
			e.preventDefault();
			contextLossCount++;
			console.warn(`[Diorame] Canvas 2D context lost (count: ${contextLossCount}) at ${new Date().toISOString()}`);
			toast.error(tRef.current('toast.canvas.lostTitle'), {
				description: tRef.current('toast.canvas.lostDesc'),
				duration: 2000,
			});
		};
		const handleContextRestored = () => {
			idle.markDirty();
			pictures.release();
			fade.release();
			console.warn(`[Diorame] Canvas 2D context restored at ${new Date().toISOString()}`);
			toast.success(tRef.current('toast.canvas.restoredTitle'), {
				duration: 2000,
			});
		};
		canvas.addEventListener('contextlost', handleContextLost);
		canvas.addEventListener('contextrestored', handleContextRestored);

		const buildRenderContext = (): RenderContext => ({
			...frame,
			state: stateRef.current,
			isDrawing: gestures.isDrawingRef.current,
			currentPoints: gestures.currentPointsRef.current,
			quickShapeHand: gestures.quickShapeRef.current.hand,
			transformState: gestures.transformRef.current,
			orbitRef: gestures.orbitRef,
			shapesByZ: scene.shapesByZRef.current,
			sortedZs: scene.sortedZsRef.current,
			waypoints: scene.waypointsRef.current,
			paperImg: textures.paperImgRef.current,
			risoGrain: textures.risoGrainRef.current,
			grungeImg: textures.grungeImgRef.current,
			particles: particlesRef.current,
			poiMarkerSetAtRef,
			flipButtonsEl: gizmoButtonsRef.current,
			w: containerRef.current?.clientWidth ?? 0,
			h: containerRef.current?.clientHeight ?? 0,
			getActiveZ,
		});

		liveCanvas.withStrokes = () => {
			if (fade.finish(ctx) || !soft) return;
			const rc = { ...buildRenderContext(), ...soft };
			// Super Riso prints the frame before (REFERENCE.md §14): the first pass gives it the strokes, the second one shows them.
			for (let pass = rc.state.postProcessingEnabled.superRiso ? 2 : 1; pass > 0; pass--) renderFrame(ctx, { ...rc, ...snapshotOf(rc) });
			soft = null;
		};

		let animationFrameId: number;
		const render = () => {
			try {
				const rc = buildRenderContext();
				const tick = idle.tick(rc);
				const moves = pictures.follow(rc, tick === 'rest');
				if (fade.step(ctx, rc, !moves && tick !== 'rest')) {
					isOwed ||= tick === 'paint';
					advanceCinema(rc, rc.w, rc.h);
				}
				// A view that has just stopped is painted once more, in strokes.
				else if (tick === 'paint' || (tick === 'advance' && (soft || isOwed))) {
					isOwed = false;
					// Not over Super Riso, which prints the frame before.
					const settles = !moves && soft?.state === rc.state && pictures.isSoft && !rc.state.postProcessingEnabled.superRiso;
					if (moves) rc.movingPictures = pictures;
					soft = moves ? { ...snapshotOf(rc), state: rc.state } : null;
					renderStats.count++;
					const snap = backdrop.before(rc);
					if (!settles || !fade.start(ctx, rc, to => renderFrame(to, rc))) renderFrame(ctx, rc);
					const stage = containerRef.current?.parentElement;
					backdrop.after(rc, snap, backdropRef.current, stage?.clientWidth ?? 0, stage?.clientHeight ?? 0);
				} else if (tick === 'advance') advanceCinema(rc, rc.w, rc.h);
			} catch (e) {
				console.error('Render loop error', e);
			}
			animationFrameId = requestAnimationFrame(render);
		};

		animationFrameId = requestAnimationFrame(render);
		return () => {
			cancelAnimationFrame(animationFrameId);
			idle.dispose();
			backdrop.release();
			pictures.stop();
			fade.release();
			liveCanvas.withStrokes = () => {};
			canvas.removeEventListener('contextlost', handleContextLost);
			canvas.removeEventListener('contextrestored', handleContextRestored);
		};
	// eslint-disable-next-line react-hooks/exhaustive-deps -- refs, the same ones for the life of the canvas: nothing restarts the loop
	}, []);
}
