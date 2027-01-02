import { useEffect, useRef } from 'react';
import { useTheme } from '../../design-system/useTheme';
import { useStrata } from './StrataContext';
import { BASE_DEPTH_STEP } from '../../constants/layers';
import { useSaveLoad } from '../../hooks/useSaveLoad';
import { useExportFlow } from '../../hooks/useExportFlow';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { usePasteLayer } from '../../hooks/usePasteLayer';
import { DiPill } from '../../design-system';
import { TopBar } from './topbar/TopBar';
import { BottomBar } from './bottombar/BottomBar';
import { LayersPanel } from './layers/LayersPanel';
import { EspacioPanel } from './espacio/EspacioPanel';
import { ColorPalette } from './colorpalette/ColorPalette';
import { ResetViewPill } from './viewport/ResetViewPill';
import { GridTogglePill } from './viewport/GridTogglePill';
import { FormatPill } from './viewport/FormatPill';
import { useIsCameraBarNarrow } from '../../hooks/useIsCameraBarCompact';
import { DRAW_BAR_LEFT, VIEW_PILL } from '../../utils/panelLayout';
import { lazyPanel } from './lazyPanel';
import { useNewInterface } from './newInterfaceLazy';
import { ToolOptionsPanel } from './drawing/ToolOptionsPanel';
import { ShowUIButton } from './viewport/ShowUIButton';
import { SuperRisoPreparing } from './fx/SuperRisoPreparing';
import { SuperRisoHealth } from './fx/SuperRisoHealth';
import { CanvasWaitHost } from './viewport/CanvasWaitHost';
import { OrbitTakePill } from './viewport/OrbitTakePill';
import { SaveDialogsV2 } from './modals/SaveDialogsV2';
import { ComplexSceneModalV2 } from './modals/ComplexSceneModalV2';
import { useGalleryOpen } from '../../hooks/useGalleryOpen';
import { useBeforeUnload } from '../../hooks/useBeforeUnload';
import { useAnimationPlayback } from '../../hooks/useAnimationPlayback';
import { CINEMA_VIEW_DEFAULTS } from '../../constants/cinemaView';

const POIPill = lazyPanel(() => import('./viewport/POIPill').then(m => m.POIPill));
const TextSessionPanel = lazyPanel(() => import('./text/TextSessionPanel').then(m => m.TextSessionPanel));
const GalleryPanel = lazyPanel(() => import('./gallery/GalleryPanel').then(m => m.GalleryPanel));
const FXPanel = lazyPanel(() => import('./fx/FXPanel').then(m => m.FXPanel));
const PerfHud = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('perf') === '1'
	? lazyPanel(() => import('./viewport/PerfHud').then(m => m.PerfHud)) : null;

// Overlay panels float above DrawingToolbar:
// BottomBar bottom = max(12px, env(safe-area-inset-bottom, 0px) + 12px)
// Overlay = BottomBar bottom + 40px (toolbar height) + 8px (gap)
//         = env(safe-area-inset-bottom, 0px) + 60px
// On desktop env() resolves to 0px → 60px.
// On iPad it adds the home-indicator inset so overlays stay above the bar.
const OVERLAY_BOTTOM = 'calc(env(safe-area-inset-bottom, 0px) + 60px)';

/**
 * V2 controls root — assembles all atoms for both DRAW and VIEW modes.
 * Each atom self-filters by mode (returns null when inactive).
 * isUIHidden is enforced at root level: all atoms are unmounted together.
 * A persistent mini-button at bottom-right allows reactivating UI when hidden.
 *
 * Also hosts 2 global side-effects:
 *   1) useKeyboardShortcuts — all global keyboard shortcuts
 *   2) mode-change effect — camera reset + first-view init when entering cinematic
 *      (first-view defaults only for a new project: `cinemaViewInitialized`)
 *
 * Note: useSaveLoad is also instantiated by DocumentPill: harmless, it holds no state of its own.
 * useExportFlow does (its question about heavy drawings), so there is one, here, for the shortcut and the menu.
 *
 * Must be mounted inside a position:relative container.
 * LayerDotsRail + ResetViewPill use position:fixed (viewport-relative).
 */
export function ControlsV2() {
	const { dark } = useTheme();
	const { state, dispatch } = useStrata();

	// Side-effect 0: warn on unsaved changes (registers/unregisters with isDirty)
	useBeforeUnload();

	// Side-effect 0b: animation playback interval
	useAnimationPlayback();

	const isPlaybackLocked = state.isAnimationMode && state.isAnimationPlaying;
	const isCameraBarNarrow = useIsCameraBarNarrow();
	// The new interface (utils/newInterface.ts). With `?interfaz=actual`, `isToday`, and nothing below changes.
	const { New: news, today: isToday } = useNewInterface();
	const New = news?.[state.mode];
	const isGalleryOpen = useGalleryOpen();

	const { handleSaveProject, handleSaveProjectAs } = useSaveLoad();
	const exportFlow = useExportFlow();
	const { handleExportRequest } = exportFlow;
	useKeyboardShortcuts({ handleExportRequest, handleSaveProject, handleSaveProjectAs });
	usePasteLayer();

	// Side-effect 3: mode-change camera reset + first-view init
	const prevModeRef = useRef(state.mode);
	useEffect(() => {
		if (prevModeRef.current === state.mode) return;
		prevModeRef.current = state.mode;

		if (state.mode === 'cinematic') {
			dispatch({ type: 'UPDATE_CAMERA', payload: { x: 0, y: 0, z: 500 } });
			// A new project gets the first-view defaults; an opened one already has its own view (LOAD_PROJECT).
			if (!state.cinemaViewInitialized) {
				dispatch({ type: 'INIT_CINEMA_VIEW', payload: CINEMA_VIEW_DEFAULTS });
			}
		} else if (state.mode === 'drawing') {
			const activeZ = state.currentLayerIndex * -BASE_DEPTH_STEP;
			dispatch({ type: 'UPDATE_CAMERA', payload: { x: 0, y: 0, z: activeZ, rotation: 0 } });
		}
	}, [state.mode, state.currentLayerIndex, state.cinemaViewInitialized, dispatch]);

	// Side-effect 4: the drawing canvas size in the state, so RESET_DRAWING_VIEW can fit the format
	// frame from any caller (pill, Space tap, after a load). The canvas is mounted before ControlsV2 (App.tsx).
	useEffect(() => {
		const el = document.querySelector<HTMLElement>('[data-drawing-canvas]');
		if (!el) return;
		const report = () => dispatch({ type: 'SET_VIEWPORT_SIZE', payload: { w: el.clientWidth, h: el.clientHeight } });
		report();
		const observer = new ResizeObserver(report);
		observer.observe(el);
		return () => observer.disconnect();
	}, [dispatch]);

	return (
		<>
			{/* All UI atoms — hidden together when isUIHidden is true */}
			{/* Wrapper applies pointer-events: none during active drag → panels become pass-through */}
			{!state.isUIHidden && (
				<div className={New && !isToday ? 'nu-old' : undefined} style={{ pointerEvents: state.isDrawing ? 'none' : undefined }}>
					{/* TopBar — absolute top-12, three slots; with the new interface, only the middle one */}
					<TopBar onExportSvg={handleExportRequest} isBare={!isToday} Modes={news?.modes} Frames={news?.frames} />

					{/* BottomBar — absolute bottom-12 center. DrawingToolbar in draw, CameraBar in view */}
					{isToday && <BottomBar />}

					{/* LayersPanel — absolute top-72 right-12, drawing mode only */}
					{isToday && <LayersPanel />}

					{/* EspacioPanel — DRAW: beside the layer pill, it is the layer panel unfolded; CINEMA: above the view pill. The new interface has it in its layers (newui/layers/) */}
					{isToday && <EspacioPanel />}

					{/* ColorPalette — absolute bottom-12 right-12, drawing mode only */}
					{isToday && <ColorPalette />}

					{/* ViewPills — fixed left-8 bottom-8, drawing mode only. Single DiPill: GridToggle · Format · ResetView */}
					{state.mode === 'drawing' && isToday && (
						<div style={{
							position: 'fixed',
							left: 8,
							bottom: 8,
							zIndex: 50,
						}}>
							<DiPill dark={dark} padding="5px">
								<GridTogglePill />
								<FormatPill />
								<ResetViewPill />
							</DiPill>
						</div>
					)}

					{/* CINEMA's view pill — the sister of DRAW's: Formato · Centrar vista · Espacio */}
					{state.mode === 'cinematic' && isToday && (
						<div style={{
							position: 'fixed',
							left: VIEW_PILL.edge,
							bottom: isCameraBarNarrow ? `calc(env(safe-area-inset-bottom, 0px) + ${VIEW_PILL.raised}px)` : VIEW_PILL.edge,
							zIndex: 50,
						}}>
							<POIPill />
						</div>
					)}

					{/* FXPanel — absolute top-50% right-12, cinematic mode only */}
					{isToday && <FXPanel needed={state.mode === 'cinematic'} />}

					{/* ToolOptionsPanel — no built-in position; floated above DrawingToolbar (tool=line only) */}
					<div style={{
						position: 'absolute',
						bottom: OVERLAY_BOTTOM,
						left: DRAW_BAR_LEFT,
						transform: 'translateX(-50%)',
						zIndex: 60,
					}}>
						{isToday && <ToolOptionsPanel dark={dark} />}
					</div>

					{/* TextSessionPanel — no built-in position; overlay above DrawingToolbar (textSession.isActive only) */}
					<div style={{
						position: 'absolute',
						bottom: OVERLAY_BOTTOM,
						left: DRAW_BAR_LEFT,
						transform: 'translateX(-50%)',
						zIndex: 60,
					}}>
						{/* Asked for with the tool, before the tap that opens it: iPadOS only brings its keyboard up for a focus given during the tap. */}
						{isToday && <TextSessionPanel needed={state.tool === 'text' || state.textSession.isActive} dark={dark} />}
					</div>
				</div>
			)}

			{/* The new interface of this mode */}
			{New && !isToday && !state.isUIHidden && <New onExportSvg={handleExportRequest} />}

			{/* Save flow questions (empty canvas, name) — outside the hidden-UI block: Ctrl+S works with the UI hidden */}
			<SaveDialogsV2 dark={dark} />
			{/* The question of a heavy SVG export — here for the same reason: Ctrl+E */}
			<ComplexSceneModalV2
				open={exportFlow.showComplexityWarning}
				onClose={exportFlow.handleCancelExport}
				onContinue={exportFlow.handleProceedWithExport}
				onUseCompressed={exportFlow.handleUseCompressedExport}
				shapeCount={exportFlow.shapeCount}
				dark={dark}
			/>
			{news ? <news.gallery dark={dark} /> : isToday && <GalleryPanel needed={isGalleryOpen} dark={dark} />}

			{/* Canvas waits (utils/canvasWait.ts): the one veil over the canvas, under the panels. Super Riso's cold compile is its first user */}
			<CanvasWaitHost />
			<SuperRisoPreparing />
			<SuperRisoHealth />

			{/* «Grabar toma» of the Free camera (canvas/orbitTake.ts): stays with the UI hidden, so the take can be stopped */}
			{news && !isToday ? <news.take /> : <OrbitTakePill />}

			{/* ?perf=1 only: frame cadence + autosave cost (tools/draw-stress). Stays visible with the UI hidden */}
			{PerfHud && <PerfHud />}

			{/* Persistent mini-button — only visible when UI is hidden, allows reactivation */}
			{state.isUIHidden && (news && !isToday ? <news.show /> : <ShowUIButton />)}

			{/* Canvas input blocker during animation playback in DRAW mode.
			    z-index 1: above canvas (auto), below all UI panels (≥50). */}
			{isPlaybackLocked && state.mode === 'drawing' && (
				<div style={{ position: 'fixed', inset: 0, zIndex: 1 }} aria-hidden="true" />
			)}
		</>
	);
}
