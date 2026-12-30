// The controls of the diorama viewer: what goes over the picture and what goes round it.
import { Ico } from '../../../design-system';
import { T, TYPE } from '../../../design-system/tokens';
import logoImg from '../../../assets/logo-symbol-ui.png';
import { useTranslation } from '../../../i18n';
import { CloseButton } from './CloseButton';
import { SHAPE_BAR_HEIGHT, ShapeBar } from './ShapeBar';
import { FxMenu } from './viewerFxMenu';
import type { ViewerParts } from './viewerParts';
import { ViewerRange } from './ViewerRange';
import { CHIP, ROUND, SOLID } from './viewerStyles';

// The outer frame («no estás en Diorame como tal, sino en algo especial»): the diorama is a rounded
// window in a surround, not the editor's full-bleed canvas. Thin, so a phone loses little picture. The surround takes
// the scene's theme: the editor's white bars in light, its dark ones in dark.
export const FRAME = { width: 14, radius: 26, light: '#ffffff', dark: '#161616', lightEdge: 'rgba(0,0,0,0.14)', darkEdge: 'rgba(255,255,255,0.14)' } as const;

// The narrowest upright phone where the logo, in the middle, clears three buttons on the right.
const LOGO_ROOM = 410;

/** Inside the window, over the picture. */
export function ViewerInside(v: ViewerParts) {
	const { t } = useTranslation();
	const { dark, ready, busy, receiving, error, shows, overEditor, framed, iconsOnly, phoneUpright, short, low, fx, anyFx, fxOpen, focalMm, canTilt, mouseTaught, status, table, fxRef, onClose } = v;
	const sensorOn = status === 'granted';
	const refused = status === 'denied' || status === 'nodata' || status === 'unsupported';
	return (
		<>
			{(!ready || busy) && (
				<div style={{ position: 'absolute', left: 0, right: 0, top: '46%', textAlign: 'center', pointerEvents: 'none' }}>
					<span style={{ ...CHIP, cursor: 'default' }}>{t('viewer.loading')}</span>
				</div>
			)}
			{v.receiver}
			{error && (
				<div style={{ position: 'absolute', left: 16, right: 16, top: '46%', textAlign: 'center' }}>
					<button type="button" style={{ ...SOLID, height: 'auto', padding: '12px 18px' }} onClick={v.onErrorRead}>{t(error)}</button>
				</div>
			)}
			{shows && (
				<>
					{/* Same order and side as the editor's top bar: file on the left (open), the theme last on the right */}
					<div style={{ position: 'absolute', top: 12, left: 12, right: 12, display: 'flex', gap: 8, pointerEvents: 'none' }}>
						{onClose && <CloseButton onClick={onClose} style={{ pointerEvents: 'auto' }} />}
						{!overEditor && <button type="button" aria-label={t('viewer.open')} title={t('viewer.open')} onClick={v.onOpen} style={{ ...(iconsOnly ? ROUND : CHIP), pointerEvents: 'auto' }}>
							<Ico name="open" size={18} />{!iconsOnly && t('viewer.open')}
						</button>}
						<span style={{ flex: 1 }} />
						{framed && (
							<button type="button" aria-label={t('viewer.resetFraming')} title={t('viewer.resetFraming')} onClick={v.onResetFraming} style={{ ...(iconsOnly ? ROUND : CHIP), pointerEvents: 'auto' }}>
								<Ico name="maximize" size={18} />{!iconsOnly && t('viewer.resetFraming')}
							</button>
						)}
						{!receiving && <><button ref={fxRef} type="button" aria-expanded={fxOpen} aria-label={t('viewer.fx')} title={t('viewer.fx')} onClick={v.onFxOpen} style={{ ...ROUND, pointerEvents: 'auto', opacity: anyFx || fxOpen ? 1 : 0.55 }}>
							<Ico name="sparkles" size={20} />
						</button>
						<button type="button" aria-label={t(dark ? 'viewer.theme.light' : 'viewer.theme.dark')} title={t(dark ? 'viewer.theme.light' : 'viewer.theme.dark')} onClick={v.onDark} style={{ ...ROUND, pointerEvents: 'auto' }}>
							<Ico name={dark ? 'sun' : 'moon'} size={20} />
						</button></>}
					</div>
					{/* The FX whoever looks can turn on and off: they start as the drawing has them */}
					{fxOpen && <FxMenu pick={fx} short={short} walks={table.walks} onToggle={v.onFx} table={table.under} />}
					{/* The fly: Diorame's mark, shown with the interface and gone with it (the same tap). An upright phone has no room
					    for it next to «Reset framing» when there is one to close too, or under LOGO_ROOM: it gives way. */}
					{!(framed && iconsOnly && (onClose || window.innerWidth < LOGO_ROOM)) && <img src={logoImg} alt="" aria-hidden draggable={false} style={{ position: 'absolute', top: 17, left: '50%', transform: 'translateX(-50%)', height: 34, opacity: 0.85, pointerEvents: 'none' }} />}
					{/* Nothing to look into yet while a drawing is on its way: these would sit on the message */}
					{!receiving && !(low && fxOpen && table.under) && <div style={{ position: 'absolute', left: 12, right: 12, bottom: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, pointerEvents: 'none' }}>
						{!sensorOn && (canTilt || !mouseTaught) && (
							<span style={{ font: `500 13px ${TYPE.manrope}`, color: T.white, textShadow: '0 1px 6px rgba(0,0,0,0.7)', textAlign: 'center', visibility: short && fxOpen ? 'hidden' : undefined }}>
								{t(!canTilt ? 'viewer.mouse.hint' : status === 'denied' ? 'viewer.motion.denied' : refused ? 'viewer.motion.nodata' : 'viewer.motion.hint')}
							</span>
						)}
						{focalMm !== null && (
							<label style={{ ...CHIP, width: '100%', maxWidth: 420, cursor: 'default', pointerEvents: 'auto' }}>
								<Ico name="ctrl-focal" size={18} />
								<ViewerRange label={t('viewer.focal')} min={Math.min(v.focalRange.min, focalMm)} max={Math.max(v.focalRange.max, focalMm)} step={1} value={focalMm} onChange={v.onFocal} />
								<span style={{ minWidth: 52, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{`${focalMm}mm`}</span>
							</label>
						)}
						{canTilt && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', pointerEvents: 'auto' }}>
							{sensorOn ? (
								<>
									<button type="button" onClick={v.onRecalibrate} style={SOLID}><Ico name="target" size={18} />{t('viewer.recalibrate')}</button>
									<button type="button" onClick={v.onMotionOff} style={CHIP}><Ico name="pause" size={18} />{t('viewer.motion.off')}</button>
								</>
							) : status !== 'nodata' && status !== 'unsupported' && (
								<button type="button" onClick={v.onMotion} style={{ ...SOLID, position: 'relative', isolation: 'isolate' }}>
									<Ico name="play" size={18} />{t(status === 'denied' ? 'viewer.motion.retry' : 'viewer.motion.enable')}
									{v.trace}
								</button>
							)}
							{ready && !error && table.button(phoneUpright)}
						</div>}
					</div>}
				</>
			)}
		</>
	);
}

/** Over the whole screen, the surround included. */
export function ViewerOutside(v: ViewerParts) {
	const { t } = useTranslation();
	const { shows, sends, shape, table, sendRef, edge, onClose } = v;
	return (
		<>
			{/* The device to look through, at the foot of the screen's left side: on the surround when the window leaves it free */}
			{shows && sends && v.canShape && (
				<ShapeBar shape={shape} onPick={v.onShape} left={`calc(${edge('left')} + 12px)`} bottom={`calc(${edge('bottom')} + 16px)`} />
			)}
			{/* «Enviar al móvil», over the device shapes: this drawing, on the device itself */}
			{shows && sends && onClose && (
				<div style={{ position: 'absolute', left: `calc(${edge('left')} + 12px)`, bottom: `calc(${edge('bottom')} + ${v.canShape ? 16 + SHAPE_BAR_HEIGHT + 16 : 16}px)`, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
					{table.sendsOut && <button type="button" onClick={() => v.onSend('table')} style={CHIP}><Ico name="table" size={18} />{t('viewer.table.button')}</button>}
					<button ref={sendRef} type="button" onClick={() => v.onSend('look')} style={CHIP}><Ico name="qr-code" size={18} />{t('viewer.send.button')}</button>
				</div>
			)}
		</>
	);
}
