// The controls of the diorama viewer in the new interface: the same as today's (viewer/ViewerControls.tsx), in loose slabs of paper.
import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from '../../../../i18n';
import type { ViewerFxPick } from '../../../../utils/viewerFx';
import type { ShapeKey } from '../../viewer/ShapeBar';
import type { ViewerParts } from '../../viewer/viewerParts';
import { Waiting } from '../waiting/Waiting';
import { Act, Acts, Card, Choices, Coming, Key, Name, Picture, Room, Ruler, Said, Slab, Spreads, Surround, type PictureName } from './pieces';

const FX: readonly { key: keyof ViewerFxPick; picture: PictureName; label: string }[] = [
	{ key: 'grunge', picture: 'grunge', label: 'fx.texture.grunge.label' },
	{ key: 'particles', picture: 'particles', label: 'fx.atmosphere.particles.label' },
	{ key: 'wiggle', picture: 'wiggle', label: 'fx.atmosphere.stopMotion.label' },
	{ key: 'ink', picture: 'livingInk', label: 'fx.atmosphere.livingInk.label' },
	{ key: 'vignette', picture: 'vignette', label: 'fx.lens.vignette.label' },
];
const SHAPES = [
	{ key: 'phone', picture: 'phone', label: 'viewer.shape.phone' },
	{ key: 'phoneWide', picture: 'phoneWide', label: 'viewer.shape.phoneWide' },
	{ key: 'tablet', picture: 'tablet', label: 'viewer.shape.tablet' },
	{ key: 'full', picture: 'monitor', label: 'viewer.shape.full' },
] as const satisfies readonly { key: ShapeKey; picture: PictureName; label: string }[];

function FxSheet({ fx, short, table, onFx }: ViewerParts) {
	const { t } = useTranslation();
	const { under, walks } = table;
	return (
		<div className="nv-box nv-sheet">
			<Choices two={short} of={FX.filter(c => c.key !== 'ink' || walks).map(c => ({ key: c.key, picture: c.picture, label: t(c.label), on: fx[c.key] === true, toggle: () => onFx(c.key) }))} />
			{under && (
				<div role="group" aria-label={t('viewer.table.brief')}>
					<div className="nv-over" aria-hidden="true">{t('viewer.table.brief')}</div>
					<Choices two={short} of={[
						{ key: 'shadow', picture: 'shadow', label: t('viewer.table.fx.shadow'), on: under.on.shadow, toggle: () => under.change({ ...under.on, shadow: !under.on.shadow }) },
						{ key: 'marks', picture: 'marks', label: t(under.apple && under.layered ? 'viewer.table.fx.marksApple' : 'viewer.table.fx.marks'), on: under.on.marks, toggle: () => under.change({ ...under.on, marks: !under.on.marks }) },
					]} />
					{under.layered && <Spreads spread={under.on.spread} onPick={spread => under.change({ ...under.on, spread })} />}
				</div>
			)}
		</div>
	);
}

/** Inside the window, over the picture. */
export function ViewerInside(v: ViewerParts) {
	const { t } = useTranslation();
	const { dark, ready, busy, receiving, error, shows, overEditor, framed, iconsOnly, phoneUpright, short, low, anyFx, fxOpen, focalMm, focalRange, canTilt, mouseTaught, status, table, fxRef, onClose } = v;
	const sensorOn = status === 'granted';
	const refused = status === 'denied' || status === 'nodata' || status === 'unsupported';
	const hint = !canTilt ? 'viewer.mouse.hint' : status === 'denied' ? 'viewer.motion.denied' : refused ? 'viewer.motion.nodata' : 'viewer.motion.hint';
	const crowded = iconsOnly && !!onClose && !overEditor;
	return (
		<>
			<Surround />
			{/* With a picture already there, a word over it */}
			{(!ready || busy) && <Room style={{ pointerEvents: 'none' }}>{focalMm === null && !receiving ? <Waiting title={t('viewer.loading')} /> : <div style={{ margin: 'auto' }}><Coming>{t('viewer.loading')}</Coming></div>}</Room>}
			{v.receiver}
			{error && (
				<Room style={{ pointerEvents: 'none' }}>
					<Card bare role="alert" style={{ pointerEvents: 'auto' }} onClick={v.onErrorRead}><p>{t(error)}</p><Acts><Act>{t('viewer.close')}</Act></Acts></Card>
				</Room>
			)}
			{shows && (
				<>
					<div className="nv-slabs">
						{(onClose || !overEditor) && (
							<Slab>
								{onClose && <Key picture="close" label={t('viewer.close')} onClick={onClose} />}
								{!overEditor && (iconsOnly ? <Key picture="open" label={t('viewer.open')} onClick={v.onOpen} />
									: <button type="button" className="nv-words" onClick={v.onOpen}><Picture name="open" />{t('viewer.open')}</button>)}
							</Slab>
						)}
						<u />
						{iconsOnly && !receiving && <><Name inRow crowded={crowded} /><u /></>}
						{!receiving && (
							<Slab>
								<Key picture="recentre" label={t('viewer.resetFraming')} disabled={!framed} onClick={v.onResetFraming} />
								<Key ref={fxRef} picture="EFFECTS" label={t('viewer.fx')} aria-expanded={fxOpen} aria-pressed={anyFx} onClick={v.onFxOpen} />
								<Key picture="darkPaper" label={t('viewer.theme.dark')} aria-pressed={dark} onClick={v.onDark} />
							</Slab>
						)}
					</div>
					{fxOpen && <FxSheet {...v} />}
					{(!iconsOnly || receiving) && <Name />}
					{!receiving && !(low && fxOpen && table.under) && (
						<div className="nv-foot">
							{!sensorOn && (canTilt || !mouseTaught) && !(short && fxOpen) && <Said>{t(hint)}</Said>}
							{(focalMm !== null || canTilt) && (
								<div className="nv-box nv-look">
									{focalMm !== null && <Ruler picture="FOCAL" label={t('viewer.focal')} said={`${focalMm} mm`} min={Math.min(focalRange.min, focalMm)} max={Math.max(focalRange.max, focalMm)} step={1} value={focalMm} onChange={v.onFocal} />}
									{canTilt && (
										<Acts>
											{sensorOn ? <><Act main onClick={v.onRecalibrate}>{t('viewer.recalibrate')}</Act><Act onClick={v.onMotionOff}>{t('viewer.motion.off')}</Act></>
												: status !== 'nodata' && status !== 'unsupported' && <Act main onClick={v.onMotion}>{t(status === 'denied' ? 'viewer.motion.retry' : 'viewer.motion.enable')}{v.trace}</Act>}
											{ready && !error && table.button(phoneUpright)}
										</Acts>
									)}
								</div>
							)}
						</div>
					)}
				</>
			)}
		</>
	);
}

/** The least there is between the window and what is outside of it (px). */
const AIR = 4;

/** Over the whole screen, the surround included. */
export function ViewerOutside({ shows, sends, canShape, shape, table, sendRef, edge, onClose, onShape, onSend }: ViewerParts) {
	const { t } = useTranslation();
	const box = useRef<HTMLDivElement>(null), isOut = shows && sends;
	// A window as tall as the screen leaves no room at its side, and the two buttons were over its corner: then they have a row of their own under
	// it, and it is that much shorter (viewer.css). With the whole screen as the window, all of it goes over the picture. Put away, it stays as it is.
	useLayoutEffect(() => {
		const root = box.current?.closest<HTMLElement>('.nv');
		if (!root) return;
		const look = () => {
			delete root.dataset.row;
			if (shape === 'full') return;
			const a = root.querySelector('.nv-window')!.getBoundingClientRect(), b = box.current!.getBoundingClientRect();
			if (b.left < a.right + AIR && b.top < a.bottom + AIR) root.dataset.row = '';
		};
		look();
		window.addEventListener('resize', look);
		return () => window.removeEventListener('resize', look);
	}, [shape, isOut, table.sendsOut, t]);
	if (!isOut) return null;
	const bottom = `calc(${edge('bottom')} + 12px)`;
	return (
		<>
			{canShape && (
				<Slab column role="group" aria-label={t('viewer.shape')} style={{ position: 'absolute', left: `calc(${edge('left')} + 10px)`, bottom }}>
					{SHAPES.map(s => <Key key={s.key} picture={s.picture} label={t(s.label)} aria-pressed={shape === s.key} onClick={() => onShape(s.key)} />)}
				</Slab>
			)}
			{onClose && (
				<div ref={box} className="nv-box nv-sends" style={{ right: `calc(${edge('right')} + 10px)`, bottom }}>
					{table.sendsOut && <Act onClick={() => onSend('table')}>{t('viewer.table.button')}</Act>}
					<Act main ref={sendRef} onClick={() => onSend('look')}>{t('viewer.send.button')}</Act>
				</div>
			)}
		</>
	);
}
