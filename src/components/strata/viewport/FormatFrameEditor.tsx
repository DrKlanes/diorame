import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useStrataLive } from '../StrataContext';
import { DiActionButton, DiPill, DiVSep, Ico, SHADOW, T, Z_INDEX, dk } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import { framePlaneScale } from '../../../utils/formatFrame';
import { FRAME_HANDLES, handleAnchor, resizeFormat, sameFormat, type FrameHandle } from '../../../utils/formatResize';
import { flatViewCamera } from '../../../utils/flatView';
import { formatGateApplies, frameViewOf, gateStage } from '../../../utils/formatGate';
import { isViewerOpen } from '../../../utils/viewerOpen';
import type { DrawFormat } from '../../../types/strataTypes';

const HIT = 44;            // touch target of a handle (px), centred on it
const KNOB = 12;           // visible square of a corner / side handle
const MOVE_KNOB = 26;      // visible disc of the centre handle
const KEY_COMMIT_MS = 600; // keyboard nudges within this pause are ONE undo step

/** What the bar shows and does, for whoever draws it. */
export type FormatBar = { lock: boolean; centre: boolean; onLock: () => void; onCentre: () => void; onDone: () => void };
/** With the new interface, how the handles and the bar look (newui/bar/FormatHandles.tsx). */
export type FormatSkin = { knob: (kind: 'corner' | 'side' | 'move') => React.ReactNode; Bar: React.ComponentType<FormatBar> };

interface Props {
	skin?: FormatSkin;
	dark: boolean;
	/** The Formato button: the bar sits just above its pill. */
	anchorRef: React.RefObject<HTMLElement>;
	onDone: () => void;
}

/**
 * «Ajustar con tiradores»: DOM handles over the Formato frame, the frame itself still drawn by the canvas
 * (drawFormatFrame). Corners and sides resize it, the centre disc moves it. The ratio is kept by default; the lock in
 * the bar is the only ratio control. Shift or Alt held during a drag resizes from the centre.
 * The centre toggle in the bar makes from-the-centre the default, for touch without
 * a keyboard; Shift or Alt then invert it for that drag. Each drag previews with SET_FORMAT and ends with ONE
 * COMMIT_FORMAT_EDIT (an undo step). Only the handles take pointer events: drawing, pinch, pan and wheel zoom keep
 * reaching the canvas, which is not touched. Keyboard: Tab to a handle, arrows nudge 1 px (Shift: 10 px; Alt: from
 * the centre); Enter or Esc end the edit.
 */
export function FormatFrameEditor({ dark, anchorRef, onDone, skin }: Props) {
	const { state, dispatch } = useStrataLive();
	const { t } = useTranslation();
	const [lock, setLock] = useState(true);
	const [centre, setCentre] = useState(false);
	const format = state.format;
	const formatRef = useRef<DrawFormat | null>(format);
	formatRef.current = format;
	const drag = useRef<{ id: number; handle: FrameHandle; x: number; y: number; start: DrawFormat } | null>(null);
	const keyEdit = useRef<{ before: DrawFormat | null; timer: number } | null>(null);

	const commitKeys = () => {
		const k = keyEdit.current;
		if (!k) return;
		window.clearTimeout(k.timer);
		keyEdit.current = null;
		dispatch({ type: 'COMMIT_FORMAT_EDIT', payload: { before: k.before, after: formatRef.current } });
	};

	// Enter / Esc end the edit (not while typing in a field). Pending keyboard nudges are committed on the way out.
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			const el = e.target as HTMLElement | null;
			if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
			if (isViewerOpen()) return; // the viewer covers it: the key is the viewer's
			if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); onDone(); }
		};
		window.addEventListener('keydown', onKey);
		return () => { window.removeEventListener('keydown', onKey); commitKeys(); };
	}, []); // eslint-disable-line react-hooks/exhaustive-deps

	const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-drawing-canvas]');
	if (!format || !canvas) return null;

	// The frame on screen: the same projection as drawFormatFrame (frameInView, then zoom and pan from the canvas centre).
	// In the 3D presets the canvas is the gate itself: the frame is placed from the stage's centre (formatGate.ts).
	const isGate = formatGateApplies(state), cr = (isGate ? gateStage() : null) ?? canvas.getBoundingClientRect();
	const cameraZ = state.mode === 'cinematic' ? flatViewCamera(state).z : state.camera.z;
	const fv = frameViewOf(state); // DRAW's view; in Plana the one it keeps
	const scale = fv.zoom * framePlaneScale(cameraZ, state.isAnimationMode); // frame plane → screen px
	const pan = fv.pan;
	const x0 = cr.left + cr.width / 2 + format.rect.x * scale + pan.x;
	const y0 = cr.top + cr.height / 2 + format.rect.y * scale + pan.y;
	const sw = format.rect.w * scale, sh = format.rect.h * scale;

	const apply = (start: DrawFormat, handle: FrameHandle, dxScreen: number, dyScreen: number, fromCenter: boolean) => {
		const next = resizeFormat(start, handle, dxScreen / scale, dyScreen / scale, lock, fromCenter);
		if (sameFormat(next, formatRef.current)) return;
		formatRef.current = next; // the commit reads it, maybe before React re-renders with it
		dispatch({ type: 'SET_FORMAT', payload: next });
	};

	const onPointerDown = (handle: FrameHandle) => (e: React.PointerEvent<HTMLDivElement>) => {
		if (drag.current || e.button > 0) return;
		e.preventDefault();
		e.stopPropagation();
		commitKeys();
		try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) { /* pointer already gone: the drag still follows the handle */ }
		drag.current = { id: e.pointerId, handle, x: e.clientX, y: e.clientY, start: format };
	};
	const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
		const d = drag.current;
		if (!d || d.id !== e.pointerId) return;
		apply(d.start, d.handle, e.clientX - d.x, e.clientY - d.y, centre !== (e.shiftKey || e.altKey));
	};
	const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
		const d = drag.current;
		if (!d || d.id !== e.pointerId) return;
		drag.current = null;
		dispatch({ type: 'COMMIT_FORMAT_EDIT', payload: { before: d.start, after: formatRef.current } });
	};
	const onKeyDown = (handle: FrameHandle) => (e: React.KeyboardEvent<HTMLDivElement>) => {
		const step = e.shiftKey ? 10 : 1;
		const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
		const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
		if (!dx && !dy) return;
		e.preventDefault();
		e.stopPropagation();
		if (!keyEdit.current) keyEdit.current = { before: format, timer: 0 };
		window.clearTimeout(keyEdit.current.timer);
		apply(format, handle, dx, dy, centre !== e.altKey);
		keyEdit.current.timer = window.setTimeout(commitKeys, KEY_COMMIT_MS);
	};

	const knobColor = T.purple;
	const knobFill = dk(dark, T.white, T.stage) as string;
	const anchor = anchorRef.current?.getBoundingClientRect(), beyond = skin ? 2 : 5;

	return createPortal(
		<>
			{skin && isGate && <div className="nu-frame-line" style={{ left: x0, top: y0, width: sw, height: sh, zIndex: Z_INDEX.formatHandles }} />}
			{FRAME_HANDLES.map(h => {
				const { fx, fy } = handleAnchor(h);
				const move = h === 'move';
				const cursor = move ? 'move' : h === 'tl' || h === 'br' ? 'nwse-resize' : h === 'tr' || h === 'bl' ? 'nesw-resize' : h === 't' || h === 'b' ? 'ns-resize' : 'ew-resize';
				return (
					<div
						key={h}
						role="button"
						tabIndex={0}
						aria-label={t(`viewport.format.handle.${h}`)}
						onPointerDown={onPointerDown(h)}
						onPointerMove={onPointerMove}
						onPointerUp={onPointerEnd}
						onPointerCancel={onPointerEnd}
						onKeyDown={onKeyDown(h)}
						style={{
							position: 'fixed',
							left: x0 + fx * sw - HIT / 2,
							top: y0 + fy * sh - HIT / 2,
							width: HIT, height: HIT,
							display: 'flex', alignItems: 'center', justifyContent: 'center',
							zIndex: Z_INDEX.formatHandles,
							cursor,
							touchAction: 'none',
							userSelect: 'none',
							WebkitUserSelect: 'none',
							WebkitTouchCallout: 'none',
							outlineOffset: -8,
						}}
					>
						{skin ? skin.knob(move ? 'move' : h.length === 2 ? 'corner' : 'side') : move ? (
							<span aria-hidden style={{
								width: MOVE_KNOB, height: MOVE_KNOB, borderRadius: '50%', background: knobFill,
								border: `1.5px solid ${knobColor}`, display: 'flex', alignItems: 'center', justifyContent: 'center',
								boxShadow: SHADOW.knob,
							}}>
								<Ico name="move" size={16} color={knobColor} />
							</span>
						) : (
							<span aria-hidden style={{
								width: KNOB, height: KNOB, borderRadius: 2, background: knobFill,
								border: `1.5px solid ${knobColor}`, boxShadow: SHADOW.knob,
							}} />
						)}
					</div>
				);
			})}
			{anchor && (
				// From a button on the right half of the screen (CINE's frame button), the bar grows to the left; it left the screen on iPad.
				<div style={{ position: 'fixed', ...(anchor.left + anchor.width / 2 > window.innerWidth / 2 ? { right: window.innerWidth - anchor.right - beyond } : { left: anchor.left - beyond }), bottom: window.innerHeight - anchor.top + 11, zIndex: Z_INDEX.formatBar }}>
					{skin ? <skin.Bar lock={lock} centre={centre} onLock={() => setLock(v => !v)} onCentre={() => setCentre(v => !v)} onDone={onDone} /> : <DiPill dark={dark} padding="5px" gap={2}>
						<DiActionButton
							name={lock ? 'lock' : 'unlock'}
							onClick={() => setLock(v => !v)}
							dark={dark}
							active={lock}
							iconWeight="secondary"
							iconSize={16}
							tooltip={t(lock ? 'viewport.format.ratioLocked' : 'viewport.format.ratioFree')}
							ariaLabel={t(lock ? 'viewport.format.ratioLocked' : 'viewport.format.ratioFree')}
						/>
						<DiActionButton
							name="scale-centre"
							onClick={() => setCentre(v => !v)}
							dark={dark}
							active={centre}
							iconWeight="secondary"
							iconSize={16}
							tooltip={t(centre ? 'viewport.format.fromCentreOn' : 'viewport.format.fromCentreOff')}
							ariaLabel={t(centre ? 'viewport.format.fromCentreOn' : 'viewport.format.fromCentreOff')}
						/>
						<DiVSep dark={dark} />
						<DiActionButton name="check" label={t('viewport.format.done')} onClick={onDone} dark={dark} iconSize={16} />
					</DiPill>}
				</div>
			)}
		</>,
		document.body,
	);
}
