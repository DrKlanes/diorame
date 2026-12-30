import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { DiModal } from './DiModal';
import { DiActionButton, DiSlider } from '../../../design-system';
import { T, dk } from '../../../design-system/tokens';
import { useStrata } from '../StrataContext';
import { useTranslation } from '../../../i18n/useTranslation';
import { cutSourceOf, finishCut, previewCut, previewCutFull, type CutSettings, type CutSource } from '../../../utils/imageImport';
import { TOLERANCE_MAX, TOLERANCE_MIN } from '../../../utils/imagePixels';
import { NEW_INTERFACE } from '../../../utils/newInterface';

const PREVIEW_W = 300, PREVIEW_H = 220;
const SETTLE_MS = 250;
// The edges the clearing starts from (top, right, bottom, left), in CutSettings.edges order.
const EDGES = [
	{ icon: 'chevron-up', label: 'image.adjust.edgeTop' },
	{ icon: 'chevron-right', label: 'image.adjust.edgeRight' },
	{ icon: 'chevron-down', label: 'image.adjust.edgeBottom' },
	{ icon: 'chevron-left', label: 'image.adjust.edgeLeft' },
] as const;
const CHECKER = 'repeating-conic-gradient(rgba(127,127,127,0.18) 0% 25%, transparent 0% 50%) 0 0 / 14px 14px';

/**
 * Background panel of an imported picture (loaded on demand by ImageAdjustHost): tolerance of the automatic
 * background removal, the edges it starts from, enclosed gaps, loose specks and trim to the drawing, with a live preview of a small copy. «Apply»
 * cuts the full picture from its original pixels (utils/imageImport.ts) in one undo step.
 */
export default function ImageAdjustPanel({ shapeId, dark, onClose }: { shapeId: string; dark: boolean; onClose: () => void }) {
	const { state, dispatch } = useStrata();
	const { t } = useTranslation();
	const [src, setSrc] = useState<CutSource | null>(null);
	const [busy, setBusy] = useState(false);
	const [s, setS] = useState<CutSettings>({ tolerance: null, holes: false, crumbs: 0.25, trim: true, edges: [true, true, true, true] });
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const stateRef = useRef(state);
	stateRef.current = state;

	useEffect(() => {
		let live = true;
		const id = stateRef.current.shapes.find(x => x.id === shapeId)?.image?.id;
		(id ? cutSourceOf(id, stateRef.current.images) : Promise.resolve(null)).catch(() => null).then(found => {
			if (!live) return;
			if (!found) { toast.error(t('toast.image.unreadableTitle')); onClose(); return; }
			setSrc(found);
			setS(prev => found.settings ?? { ...prev, tolerance: found.bg ? found.bg.auto : null });
		});
		return () => { live = false; };
	}, [shapeId, t, onClose]);

	// The preview follows the sliders one frame later on the small copy, so a drag never queues cuts; once the settings
	// rest for SETTLE_MS, the full picture's cut replaces it (what «Apply» will give).
	useEffect(() => {
		if (!src) return;
		const show = (img: ImageData | HTMLCanvasElement) => {
			const c = canvasRef.current;
			if (!c) return;
			c.width = img.width; c.height = img.height;
			const f = Math.min(PREVIEW_W / img.width, PREVIEW_H / img.height);
			c.style.width = `${img.width * f}px`; c.style.height = `${img.height * f}px`;
			const ctx = c.getContext('2d')!;
			if (img instanceof ImageData) ctx.putImageData(img, 0, 0);
			else ctx.drawImage(img, 0, 0);
		};
		const raf = requestAnimationFrame(() => show(previewCut(src, s)));
		const settle = setTimeout(() => show(previewCutFull(src, s)), SETTLE_MS);
		return () => { cancelAnimationFrame(raf); clearTimeout(settle); };
	}, [src, s]);

	const apply = () => {
		const shape = stateRef.current.shapes.find(x => x.id === shapeId);
		if (!src || !shape) { onClose(); return; }
		setBusy(true);
		// One frame for the busy state to show: the full-size cut is synchronous.
		setTimeout(() => {
			const pic = finishCut(src, s, shape.points);
			if (pic) {
				dispatch({ type: 'REPLACE_IMAGE', payload: { shapeId, id: pic.id, asset: pic.asset, inks: pic.inks, points: pic.points } });
				toast.success(t('toast.image.adjustedTitle'), { duration: 3000 });
			}
			onClose();
		}, 30);
	};

	const muted = dk(dark, T.muted, T.textDarkMuted) as string;
	const tol = s.tolerance ?? TOLERANCE_MIN;
	const check = (label: string, on: boolean, flip: () => void, hint?: string) => (
		<label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', cursor: 'pointer', fontSize: 12 }}>
			<input type="checkbox" checked={on} onChange={flip} style={{ marginTop: 2, accentColor: T.purple }} />
			<span>{label}{hint && <span style={{ display: 'block', fontSize: 11, color: muted }}>{hint}</span>}</span>
		</label>
	);

	return (
		<DiModal open onClose={busy ? () => {} : onClose} size="sm" dark={dark}>
			<DiModal.Header title={t('image.adjust.title')} />
			<DiModal.Body>
				<div style={{ height: PREVIEW_H, borderRadius: 10, background: CHECKER, isolation: 'isolate', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: 14 }}>
					{src
						? <canvas ref={canvasRef} />
						: <span style={{ fontSize: 12, color: muted }}>{t('image.adjust.loading')}</span>}
				</div>
				<div style={{ display: 'flex', flexDirection: 'column', gap: 12, opacity: src ? 1 : NEW_INTERFACE ? 0.34 : 0.5, pointerEvents: src && !busy ? 'auto' : 'none' }}>
					{src && !src.bg
						? <span style={{ fontSize: 12 }}>{t('image.adjust.noBackground')}</span>
						: <DiSlider label={t('image.adjust.tolerance')} formattedValue={String(Math.round((tol - TOLERANCE_MIN) / (TOLERANCE_MAX - TOLERANCE_MIN) * 100))}
							value={tol} min={TOLERANCE_MIN} max={TOLERANCE_MAX} step={0.005}
							onChange={v => setS(p => ({ ...p, tolerance: v }))} />}
					{src?.bg && (
						<div style={{ display: 'flex', alignItems: 'center', gap: 2, fontSize: 12 }}>
							<span style={{ flexGrow: 1 }}>{t('image.adjust.edges')}</span>
							{EDGES.map((e, i) => (
								<DiActionButton key={e.icon} name={e.icon} dark={dark} active={s.edges[i]} tooltip={t(e.label)}
									onClick={() => setS(p => ({ ...p, edges: p.edges.map((on, j) => (j === i ? !on : on)) }))} />
							))}
						</div>
					)}
					{src?.bg && check(t('image.adjust.holes'), s.holes, () => setS(p => ({ ...p, holes: !p.holes })), t('image.adjust.holesHint'))}
					<DiSlider label={t('image.adjust.crumbs')} formattedValue={s.crumbs === 0 ? t('image.adjust.off') : String(Math.round(s.crumbs * 100))}
						value={s.crumbs} min={0} max={1} step={0.01}
						onChange={v => setS(p => ({ ...p, crumbs: v }))} />
					{check(t('image.adjust.trim'), s.trim, () => setS(p => ({ ...p, trim: !p.trim })), t('image.adjust.trimHint'))}
				</div>
			</DiModal.Body>
			<DiModal.Footer>
				<DiModal.SecondaryAction onClick={onClose} disabled={busy}>{t('image.adjust.cancel')}</DiModal.SecondaryAction>
				<DiModal.PrimaryAction onClick={apply} disabled={!src || busy}>{t(busy ? 'image.adjust.applying' : 'image.adjust.apply')}</DiModal.PrimaryAction>
			</DiModal.Footer>
		</DiModal>
	);
}
