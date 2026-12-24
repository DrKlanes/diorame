import { useCallback } from 'react';
import { toast } from 'sonner';
import { useStrata } from '../components/strata/StrataContext';
import { useTranslation } from '../i18n/useTranslation';
import { MAX_LAYERS } from '../constants/layers';
import { ALWAYS_FITS, DRAWING_WEIGHT, weightOf } from '../constants/svgImport';
import { startCanvasWait } from '../utils/canvasWait';
import { importSpot, roomFor, strokeFinished } from '../utils/importSpot';
import { reloadAction } from '../utils/reloadAction';
import { readSvgFile, svgShapes } from '../utils/svgImport';
import type { SvgLost } from '../utils/svgRead';

const SVG_TOAST = 'svg-unavailable';
/** One notice, however many files find no layer. */
const LAYERS_TOAST = 'svg-no-layer';

/** What could not be brought in, in the order it is told; the text has its own sentence. */
const LOST = ['gradients', 'transparency', 'effects', 'images', 'patterns', 'masks', 'blend', 'markers'] as const satisfies readonly (keyof SvgLost)[];

/**
 * An SVG into the open drawing, from the same doors as a picture (useImageImport): each main group a layer of Blobs, centred
 * in the view, in one undo step, with the Move tool picked. Everything or nothing. Answers whether the files that came with
 * it can follow: not while its notice offers to bring it in another way.
 *
 * With more groups than layers there are, the notice offers it whole on a single one (`oneLayer`), and then goes on with
 * `after`: the files that came with it.
 */
export function useSvgImport() {
	const { dispatch, getState } = useStrata();
	const { t } = useTranslation();

	return useCallback(async function importSvg(file: File, after?: () => void, oneLayer = false): Promise<boolean> {
		const s0 = getState();
		const wait = startCanvasWait({ title: 'viewport.svg.title', hint: 'viewport.svg.hint' });
		const out = await readSvgFile(file, {
			side: importSpot(s0).side,
			budget: Math.max(ALWAYS_FITS, DRAWING_WEIGHT - weightOf(s0.shapes)),
			most: roomFor(s0).layers,
			oneLayer,
		}).catch(() => ({ kind: 'read' as const }));
		await strokeFinished(getState);
		const s = getState();
		const free = Math.max(0, roomFor(s).layers);
		const count = out.kind === 'tooMany' ? out.count : out.kind === 'ok' ? out.layers.length : 0;
		if (out.kind !== 'ok' || count > free || s.isExporting) {
			wait.end({ atOnce: true });
			const long = { duration: 12000 };
			const offer = {
				duration: 20000,
				action: { label: t('toast.svg.oneLayer'), onClick: () => { void importSvg(file, undefined, true).then(ok => { if (ok) after?.(); }); } },
			};
			if (count && !free) toast.error(t('toast.image.layersFullTitle'), { id: LAYERS_TOAST, description: t('toast.svg.layersFullDesc') });
			else if (count > free) {
				if (count > MAX_LAYERS) toast.error(t('toast.svg.tooManyTitle', { count }), { description: t('toast.svg.tooManyDesc', { max: MAX_LAYERS }), ...offer });
				else toast.error(t('toast.svg.noRoomTitle', { count }), { description: t('toast.svg.noRoomDesc', { free }), ...offer });
				return false;
			}
			else if (out.kind === 'tooHeavy') toast.error(t('toast.svg.tooHeavyTitle'), { description: t('toast.svg.tooHeavyDesc'), ...long });
			else if (out.kind === 'empty' && out.lost.text) toast.error(t('toast.svg.onlyTextTitle'), { description: t('toast.svg.lostText'), ...long });
			else if (out.kind === 'empty') toast.error(t('toast.svg.emptyTitle'), { description: t('toast.svg.emptyDesc') });
			else if (out.kind === 'unavailable') toast.error(t('toast.svg.unavailableTitle'), {
				id: SVG_TOAST,
				description: t('toast.psd.unavailableDesc'),
				duration: 20000,
				action: reloadAction(SVG_TOAST, t),
			});
			else if (out.kind === 'read') toast.error(t('toast.svg.unreadableTitle'), { description: t('toast.svg.unreadableDesc') });
			return true;
		}
		wait.end();
		const { cx, cy } = importSpot(s);
		dispatch({ type: 'ADD_SHAPE_LAYERS', payload: svgShapes(out.layers, cx, cy) });
		if (s.mode === 'drawing' && s.tool !== 'move') dispatch({ type: 'SET_TOOL', payload: 'move' });
		const lost = LOST.filter(k => out.lost[k]).map(k => t(`toast.svg.lost.${k}`));
		const told = [lost.length && t('toast.svg.doneLostDesc', { list: lost.join(', ') }), out.lost.text && t('toast.svg.lostText')].filter(Boolean);
		toast(count > 1 ? t('toast.svg.doneManyTitle', { count }) : t('toast.svg.doneTitle'), {
			description: told.length ? told.join(' ') : count > 1 ? t('toast.svg.doneManyDesc') : t('toast.svg.doneDesc'),
			duration: told.length ? 12000 : 5000,
		});
		return true;
	}, [dispatch, getState, t]);
}
