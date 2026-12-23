import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStrata } from '../StrataContext';
import { Ico } from '../../../design-system';
import { T, TYPE, dk } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';
import { useReducedMotion } from '../../../hooks/useReducedMotion';
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { MAX_LAYER_POSITION, positionList, positionRange } from '../../../utils/layerDepth';
import {
	BADGE, KEY_STEP, RAIL_STEP, SHEET_SKEW_DEG, STAGE,
	badgeSpots, railPoint, sheetCorner, sheetSize, snapPosition, travelToPositions,
} from '../../../utils/espacioGeometry';
import type { LayerThumbs } from '../../../hooks/useLayerThumbs';
import { EYE, KindMark, LayerEye, colourKind } from './EspacioMarks';

// The stage of «Espacio»: the rail with its ten marks, one sheet per layer standing on it with the layer's own
// drawing, and the layers' numbers on the rail. A sheet or a number is dragged along the rail (pointer events: finger,
// Pencil and mouse alike); a number is also a slider for the keyboard. A drag is SET_LAYER_POSITION while it lasts and
// one COMMIT_LAYER_POSITIONS at the end (one undo step); a tap goes to the layer, a double tap puts it back.
// The marks (EspacioMarks), both on the number: an eye beside it, and a letter on its rim for a gradient or a fade.

// px a pointer may wander and still be a tap: a finger and a Pencil never land and lift on the same pixel.
const DRAG_SLOP = { mouse: 4, touch: 10 };
const DOUBLE_TAP_MS = 450;
const SWAP_MS = 280;         // two layers changing places
const TOUCH = 30;             // the number's touch target, larger than the number
const MARKS = Array.from({ length: MAX_LAYER_POSITION + 1 }, (_, i) => i);
// A mark of the rail is a tick across it: the unit vector square to the rail.
const RAIL_LENGTH = Math.hypot(RAIL_STEP.x, RAIL_STEP.y);
const TICK = { x: RAIL_STEP.y / RAIL_LENGTH, y: -RAIL_STEP.x / RAIL_LENGTH };
const MOVE_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End']);

type Drag = { index: number; pointerId: number; x: number; y: number; from: number; moved: boolean; last: number };

interface EspacioStageProps {
	dark: boolean;
	/** The stage's zoom on screen (1 unless the window had to shrink). */
	scale: number;
	pictures: LayerThumbs;
	/** The layer under the hand (dragged, or its number focused or pointed at), for the window's readout. */
	held: number | null;
	onHeld: (index: number | null) => void;
	formatPosition: (p: number) => string;
}

function SheetPicture({ source, w, h }: { source: HTMLCanvasElement; w: number; h: number }) {
	const ref = useRef<HTMLCanvasElement>(null);
	// Before the paint: a sheet that takes another's picture (layers changing places) never shows the old one.
	useLayoutEffect(() => {
		const canvas = ref.current;
		if (!canvas || source.width === 0) return;
		canvas.width = source.width; canvas.height = source.height;
		canvas.getContext('2d')?.drawImage(source, 0, 0);
	}, [source]);
	return <canvas ref={ref} style={{ width: w, height: h, display: 'block', pointerEvents: 'none' }} />;
}

export function EspacioStage({ dark, scale, pictures, held, onHeld, formatPosition }: EspacioStageProps) {
	const { state, dispatch } = useStrata();
	const { t } = useTranslation();
	const still = useReducedMotion();
	const { totalLayers, currentLayerIndex, hiddenLayers, locked3DLayers } = state;

	const positions = positionList(state.layerPositions, totalLayers);
	const spots = badgeSpots(positions);
	const sheet = sheetSize(pictures.aspect);

	// Layers that change places (the arrows of the layer pill, undo): the order is not dragged here, but it is seen
	// here. Each sheet comes from where its drawing stood, so the two are seen crossing. `contents`: the first shape
	// of each layer, what tells one drawing from another.
	const contents = useMemo(() => {
		const ids: (string | null)[] = Array.from({ length: totalLayers }, () => null);
		for (const s of state.shapes) {
			const i = Math.round(Math.abs(s.zIndex / BASE_DEPTH_STEP));
			if (i < totalLayers && ids[i] === null) ids[i] = s.id;
		}
		return ids;
	}, [state.shapes, totalLayers]);
	const stageRef = useRef<HTMLDivElement>(null);
	const seenRef = useRef<{ contents: (string | null)[]; positions: number[] } | null>(null);
	useLayoutEffect(() => {
		const seen = seenRef.current;
		seenRef.current = { contents, positions };
		if (!seen || seen.contents === contents || seen.contents.length !== contents.length || still) return;
		const cameFrom = contents.map(id => (id === null ? -1 : seen.contents.indexOf(id)));
		contents.forEach((id, here) => {
			// An empty layer came from where the drawing that took its place went.
			const before = id !== null ? cameFrom[here] : cameFrom.findIndex((k, n) => k === here && seen.contents[n] === null);
			if (before < 0 || before === here) return;
			const a = sheetCorner(seen.positions[before]), b = sheetCorner(positions[here]);
			if (Math.hypot(a.x - b.x, a.y - b.y) < 1) return;
			stageRef.current?.querySelector<HTMLElement>(`[data-espacio-sheet="${here}"]`)?.animate(
				[{ translate: `${a.x - b.x}px ${a.y - b.y}px` }, { translate: '0px 0px' }],
				{ duration: SWAP_MS, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
			);
		});
	});

	const dragRef = useRef<Drag | null>(null);
	const lastTapRef = useRef<{ index: number; time: number } | null>(null);
	const keyPendingRef = useRef(false);
	// The window can close with a layer still in hand (another finger, animation mode): what was moved is its step too.
	useEffect(() => () => { if (dragRef.current?.moved || keyPendingRef.current) dispatch({ type: 'COMMIT_LAYER_POSITIONS' }); }, [dispatch]);
	const [dragging, setDragging] = useState<number | null>(null);
	const [snapped, setSnapped] = useState<number | null>(null);

	const down = (index: number) => (e: React.PointerEvent<HTMLElement>) => {
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		if (dragRef.current) return;
		e.currentTarget.setPointerCapture(e.pointerId);
		dragRef.current = { index, pointerId: e.pointerId, x: e.clientX, y: e.clientY, from: positions[index], moved: false, last: positions[index] };
		onHeld(index);
	};
	const move = (e: React.PointerEvent<HTMLElement>) => {
		const d = dragRef.current;
		if (!d || d.pointerId !== e.pointerId) return;
		const dx = e.clientX - d.x, dy = e.clientY - d.y;
		if (!d.moved && Math.hypot(dx, dy) < (e.pointerType === 'mouse' ? DRAG_SLOP.mouse : DRAG_SLOP.touch)) return;
		if (!d.moved) { d.moved = true; setDragging(d.index); }
		const target = snapPosition(d.from + travelToPositions(dx, dy, scale));
		if (target === d.last) return;
		d.last = target;
		setSnapped(Number.isInteger(target) ? target : null);
		dispatch({ type: 'SET_LAYER_POSITION', payload: { layerIndex: d.index, position: target } });
	};
	const up = (e: React.PointerEvent<HTMLElement>) => {
		const d = dragRef.current;
		if (!d || d.pointerId !== e.pointerId) return;
		dragRef.current = null;
		setDragging(null);
		setSnapped(null);
		onHeld(null);
		if (d.moved) {
			lastTapRef.current = null;
			dispatch({ type: 'COMMIT_LAYER_POSITIONS' });
			return;
		}
		if (e.type === 'pointercancel') return;
		const now = performance.now(), last = lastTapRef.current;
		if (last && last.index === d.index && now - last.time < DOUBLE_TAP_MS) {
			lastTapRef.current = null;
			dispatch({ type: 'RESET_LAYER_POSITION', payload: d.index });
			return;
		}
		lastTapRef.current = { index: d.index, time: now };
		if (d.index !== currentLayerIndex) dispatch({ type: 'SET_CURRENT_LAYER', payload: d.index });
	};
	const pointer = (index: number) => ({ onPointerDown: down(index), onPointerMove: move, onPointerUp: up, onPointerCancel: up });

	const commitKeys = () => {
		if (!keyPendingRef.current) return;
		keyPendingRef.current = false;
		dispatch({ type: 'COMMIT_LAYER_POSITIONS' });
	};
	const keyDown = (index: number) => (e: React.KeyboardEvent) => {
		const here = positions[index];
		const range = positionRange(state.layerPositions, totalLayers, index);
		let target: number | null = null;
		// Down and right go the way the rail runs: towards the front.
		if (e.key === 'ArrowDown' || e.key === 'ArrowRight') target = e.shiftKey ? Math.floor(here + 1) : Math.round((here + KEY_STEP) * 10) / 10;
		else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') target = e.shiftKey ? Math.ceil(here - 1) : Math.round((here - KEY_STEP) * 10) / 10;
		else if (e.key === 'PageDown') target = Math.floor(here + 1);
		else if (e.key === 'PageUp') target = Math.ceil(here - 1);
		else if (e.key === 'Home') target = range.min;
		else if (e.key === 'End') target = range.max;
		else if (e.key === 'Delete' || e.key === 'Backspace') {
			e.preventDefault(); e.stopPropagation();
			commitKeys();
			dispatch({ type: 'RESET_LAYER_POSITION', payload: index });
			return;
		} else if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault(); e.stopPropagation();
			if (index !== currentLayerIndex) dispatch({ type: 'SET_CURRENT_LAYER', payload: index });
			return;
		}
		if (target === null) return;
		e.preventDefault(); e.stopPropagation();
		keyPendingRef.current = true;
		dispatch({ type: 'SET_LAYER_POSITION', payload: { layerIndex: index, position: target } });
	};
	// A key held down repeats keydown: the step of undo is one, when it is let go (or the focus leaves).
	const keyUp = (e: React.KeyboardEvent) => { if (MOVE_KEYS.has(e.key)) commitKeys(); };

	const line = dk(dark, T.border, T.borderDark);
	const glide = still ? 'none' : 'left 0.18s ease-out, top 0.18s ease-out, opacity 0.15s';
	const from = railPoint(0), to = railPoint(MAX_LAYER_POSITION);

	return (
		<div style={{ width: STAGE.w * scale, height: STAGE.h * scale, flexShrink: 0 }}>
			<div ref={stageRef} style={{ position: 'relative', width: STAGE.w, height: STAGE.h, transform: `scale(${scale})`, transformOrigin: 'top left', touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}>
				<svg width={STAGE.w} height={STAGE.h} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'visible' }} aria-hidden="true">
					{/* A ruler, not dots: in Diorame a row of dots is pressed (the layers' rail). */}
					<line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={line} strokeWidth={1} strokeLinecap="round" />
					{MARKS.map(m => {
						const p = railPoint(m), on = snapped === m, half = on ? 7 : 4;
						return <line key={m} x1={p.x - TICK.x * half} y1={p.y - TICK.y * half} x2={p.x + TICK.x * half} y2={p.y + TICK.y * half} stroke={on ? T.purple : dk(dark, T.muted, T.textDarkSubtle)} strokeWidth={on ? 2 : 1} strokeLinecap="round" />;
					})}
					{positions.map((p, i) => {
						const a = railPoint(spots[i]), b = sheetCorner(p);
						return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={i === currentLayerIndex ? T.purple : line} strokeWidth={1} style={{ transition: dragging === i ? 'none' : still ? 'none' : 'all 0.18s ease-out' }} />;
					})}
				</svg>

				{positions.map((p, i) => {
					const at = sheetCorner(p);
					const active = i === currentLayerIndex, hidden = hiddenLayers.includes(i), pinned = locked3DLayers.includes(i);
					const empty = !pictures.inked[i];
					const picture = pictures.thumbs[i];
					// The layers in front of the one in hand let it be seen.
					const aside = held !== null && i > held;
					return (
						<div
							key={i}
							data-espacio-sheet={i}
							{...pointer(i)}
							style={{
								position: 'absolute',
								left: at.x,
								top: at.y - sheet.h,
								width: sheet.w,
								height: sheet.h,
								transform: `skewY(${SHEET_SKEW_DEG}deg)`,
								transformOrigin: 'bottom left',
								boxSizing: 'border-box',
								borderRadius: 3,
								overflow: 'hidden',
								// A sheet of glass: what stands behind shows through where the layer has no ink.
								backgroundColor: dk(dark, empty ? 'rgba(120,120,120,0.04)' : 'rgba(120,120,120,0.08)', empty ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.07)'),
								outline: active ? `1.5px solid ${T.purple}` : `1px ${empty ? 'dashed' : 'solid'} ${line}`,
								outlineOffset: -1,
								boxShadow: active ? '0 6px 18px rgba(154, 15, 249, 0.30)' : 'none',
								opacity: (hidden ? 0.4 : 1) * (aside ? 0.22 : 1),
								transition: dragging === i ? 'opacity 0.15s' : glide,
								cursor: dragging === i ? 'grabbing' : 'grab',
							}}
						>
							{picture && <SheetPicture source={picture} w={sheet.w} h={sheet.h} />}
							{(hidden || pinned) && (
								<div style={{ position: 'absolute', top: 2, left: 2, display: 'flex', flexDirection: 'column', gap: 1, pointerEvents: 'none' }}>
									{hidden && <Ico name="eye-off" size={11} color={dk(dark, T.dark, T.textDark) as string} />}
									{pinned && <Ico name="pin" size={11} color={dk(dark, T.dark, T.textDark) as string} />}
								</div>
							)}
						</div>
					);
				})}

				{positions.map((p, i) => {
					const at = railPoint(spots[i]);
					const active = i === currentLayerIndex, hidden = hiddenLayers.includes(i), pinned = locked3DLayers.includes(i);
					const range = positionRange(state.layerPositions, totalLayers, i);
					const kind = colourKind(state, i, pictures.inked[i]);
					const notes = [
						hidden ? t('espacio.layer.hidden') : null,
						pinned ? t('espacio.layer.pinned') : null,
						!pictures.inked[i] ? t('espacio.layer.empty') : null,
						kind ? t(`palette.segment.${kind}`) : null,
					].filter(Boolean);
					return (
						<React.Fragment key={i}>
							<button
								type="button"
								role="slider"
								data-espacio-layer={i}
								aria-label={t('layers.row.name', { n: i + 1 })}
								// The layer the pill's buttons and the brush act on.
								aria-current={active || undefined}
								aria-orientation="vertical"
								aria-valuemin={range.min}
								aria-valuemax={range.max}
								aria-valuenow={p}
								aria-valuetext={[t('espacio.layer.position', { p: formatPosition(p) }), ...notes].join(', ')}
								{...pointer(i)}
								onKeyDown={keyDown(i)}
								onKeyUp={keyUp}
								onFocus={() => onHeld(i)}
								onBlur={() => { commitKeys(); if (!dragRef.current) onHeld(null); }}
								onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !dragRef.current) onHeld(i); }}
								onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !dragRef.current && document.activeElement !== e.currentTarget) onHeld(null); }}
								// A press takes no focus (DiActionButton): Tab still reaches it.
								onMouseDown={(e) => e.preventDefault()}
								className="di-espacio-number"
								style={{
									position: 'absolute',
									left: at.x - TOUCH / 2,
									top: at.y - TOUCH / 2,
									width: TOUCH,
									height: TOUCH,
									padding: 0,
									border: 'none',
									background: 'none',
									display: 'flex',
									alignItems: 'center',
									justifyContent: 'center',
									zIndex: held === i ? 3 : active ? 2 : 1,
									transition: dragging === i ? 'none' : glide,
									cursor: dragging === i ? 'grabbing' : 'grab',
									touchAction: 'none',
								}}
							>
								<span style={{
									width: BADGE,
									height: BADGE,
									boxSizing: 'border-box',
									borderRadius: '50%',
									border: active ? 'none' : `1px ${hidden ? 'dashed' : 'solid'} ${line}`,
									backgroundColor: active ? T.purple : dk(dark, T.white, T.panelDarkOpaque),
									color: active ? T.white : dk(dark, T.dark, T.textDark),
									fontFamily: TYPE.badge.family,
									fontWeight: TYPE.badge.weight,
									fontSize: 10,
									lineHeight: 1,
									display: 'flex',
									alignItems: 'center',
									justifyContent: 'center',
									boxShadow: held === i ? `0 0 0 3px ${dk(dark, T.purple10, T.purple20)}` : 'none',
								}}>
									{i + 1}
								</span>
								{kind && <KindMark dark={dark} name={t(`palette.segment.${kind}`)} style={{ left: TOUCH / 2 + 4, top: 0 }} />}
							</button>
							<LayerEye
								dark={dark}
								hidden={hidden}
								label={t(hidden ? 'espacio.layer.show' : 'espacio.layer.hide', { n: i + 1 })}
								onToggle={() => dispatch({ type: 'TOGGLE_LAYER_VISIBILITY', payload: i })}
								style={{ left: at.x - EYE.gap - EYE.w, top: at.y - EYE.h / 2, zIndex: 1, transition: dragging === i ? 'none' : glide }}
							/>
						</React.Fragment>
					);
				})}
			</div>
		</div>
	);
}
