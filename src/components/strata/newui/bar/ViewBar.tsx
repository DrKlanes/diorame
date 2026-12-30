// How the drawing is looked at, at the bottom left: back to the centre, the format (useFormatSheet.tsx), the colour of the paper and the
// composition guide.
// Off the corner and the bottom edge, that on an iPad are the system's.
import { useRef } from 'react';
import { useTranslation } from '../../../../i18n';
import { localizeShortcut } from '../../../../utils/keyboardShortcuts';
import { useStrata } from '../../StrataContext';
import { Icon } from '../glyphs';
import { useFormatSheet } from './useFormatSheet';
import { usePaper } from './usePaper';
import { usePiece, type Key } from './usePiece';

export function ViewBar({ dark }: { dark: boolean }) {
	const { state, dispatch } = useStrata();
	const { t } = useTranslation();
	const root = useRef<HTMLDivElement>(null), format = useFormatSheet(root, dark), paper = usePaper();
	const keys: Record<string, Key> = {
		centre: { tip: { text: t(state.format ? 'viewport.resetViewFormat' : 'viewport.resetView'), shortcut: localizeShortcut('Space', t) }, act: () => dispatch({ type: 'RESET_DRAWING_VIEW' }) },
		guide: { tip: { text: t('viewport.compositionGuide') }, act: () => dispatch({ type: 'TOGGLE_GRID' }) },
		paper: paper.key,
		...format.keys,
	};
	usePiece(root, 'right', keys);

	return (
		<>
			<div ref={root} className="nu-piece nu-look" data-open={format.isOpen || undefined}>
				<div className="nu-plate" />
				<div className="nu-keys-row" data-part>
					<button type="button" className="nu-key" data-key="centre" aria-label={keys.centre.tip.text}><Icon name="recentre" /></button>
					{format.button}
					{paper.button}
					<button type="button" className="nu-key" data-key="guide" aria-label={keys.guide.tip.text} aria-pressed={state.gridEnabled}><i /><Icon name="guide" /></button>
				</div>
				{format.sheet}
			</div>
			{format.editor}
		</>
	);
}
