// How the handles of the format and their bar look (viewport/FormatFrameEditor.tsx, that is who moves them): the ones of the Move box
// (../drawn.ts), and in the middle a dot with four around. In DRAW and in CINEMA.
import { useRef } from 'react';
import { useTranslation } from '../../../../i18n';
import type { FormatBar, FormatSkin } from '../../viewport/FormatFrameEditor';
import { Icon } from '../glyphs';
import { usePiece, type Key } from './usePiece';

const AROUND = [[-10, 0], [10, 0], [0, -10], [0, 10]];

function Bar({ lock, centre, onLock, onCentre, onDone }: FormatBar) {
	const { t } = useTranslation();
	const root = useRef<HTMLDivElement>(null);
	const keys: Record<string, Key> = {
		ratio: { tip: { text: t(lock ? 'viewport.format.ratioLocked' : 'viewport.format.ratioFree') }, act: onLock },
		fromCentre: { tip: { text: t(centre ? 'viewport.format.fromCentreOn' : 'viewport.format.fromCentreOff') }, act: onCentre },
		done: { tip: { text: t('viewport.format.done') }, act: onDone },
	};
	usePiece(root, 'above', keys);
	return (
		<div className="nu">
			<div ref={root} className="nu-piece nu-handles">
				<div className="nu-plate" />
				<div className="nu-keys-row" data-part>
					<button type="button" className="nu-key" data-key="ratio" aria-label={keys.ratio.tip.text} aria-pressed={lock}><i /><Icon name={lock ? 'lock' : 'unlock'} /></button>
					<button type="button" className="nu-key" data-key="fromCentre" aria-label={keys.fromCentre.tip.text} aria-pressed={centre}><i /><Icon name="fromCentre" /></button>
					<button type="button" className="nu-item nu-choice" data-key="done" data-act="done">{keys.done.tip.text}</button>
				</div>
			</div>
		</div>
	);
}

export const FORMAT_SKIN: FormatSkin = {
	knob: kind => (
		<svg className="nu nu-knob" width={44} height={44} viewBox="-22 -22 44 44" aria-hidden="true">
			{kind === 'move' && AROUND.map(([x, y]) => <circle key={`${x} ${y}`} cx={x} cy={y} r={2} />)}
			<circle r={kind === 'side' ? 3.5 : kind === 'move' ? 4.5 : 5.5} />
		</svg>
	),
	Bar,
};
