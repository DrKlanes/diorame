// The settings of Super Riso, in a column at the left of CINEMA that is opened from its options in the row (EffectOptions.tsx): the
// three techniques on top and, under them, every control of today's panel, in its order (fx/SuperRisoBlock.tsx). It stays while the
// drawing is touched; what closes it is its cross, Escape in it, its own button, or turning Super Riso off.
import { useEffect } from 'react';
import { hideCinemaHint } from '../../../../hooks/useCinemaHint';
import { useFxToggle } from '../../../../hooks/useFxToggle';
import { setEspacioOpen, useEspacioOpen } from '../../../../hooks/useEspacioOpen';
import { useIsCameraBarNarrow } from '../../../../hooks/useIsCameraBarCompact';
import { useSuperRisoExport } from '../../../../hooks/useSuperRisoExport';
import { useIsStandalone } from '../../../../hooks/useIsStandalone';
import { useIsAnimationBarStacked } from '../../../../hooks/useTopBarRoom';
import { useTranslation } from '../../../../i18n';
import { rightPanelInsets } from '../../../../utils/panelLayout';
import { SuperRisoControls } from '../../fx/SuperRisoBlock';
import { useStrata } from '../../StrataContext';
import { Icon } from '../glyphs';
import './print.css';
import { TECHNIQUES } from './print';

export function PrintSettings({ dark, onClose }: { dark: boolean; onClose: () => void }) {
	const { state, dispatch } = useStrata();
	const { t } = useTranslation();
	const { on } = useFxToggle(), toLab = useSuperRisoExport();
	const waiting = state.postProcessingSnapshot, isOn = (waiting ?? on).superRiso, { technique } = state.postProcessing.superRiso;
	// On an upright tablet it and the larger view of the layers do not fit side by side: the last one asked for stays.
	const isNarrow = useIsCameraBarNarrow(), isEspacioOpen = useEspacioOpen(), secondRow = useIsAnimationBarStacked() && isNarrow && state.isAnimationMode;
	const { top } = rightPanelInsets(0, useIsStandalone(), secondRow);
	useEffect(() => { if (isNarrow) setEspacioOpen(false); }, [isNarrow]);
	useEffect(hideCinemaHint, []);
	const isLeaving = !isOn || (isNarrow && isEspacioOpen);
	useEffect(() => { if (!isOn) onClose(); }, [isOn, onClose]);
	if (isLeaving) return null;

	return (
		<div className="nu-print" style={{ top }}>
			<section data-box aria-label={t('fx.superRiso.label')} data-waiting={waiting ? '' : undefined} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
				<header data-head>
					<b>{t('fx.superRiso.label')}</b>
					<button type="button" data-close className="nu-key" aria-label={t('common.close')} title={t('common.close')} onClick={onClose}><Icon name="close" size={18} /></button>
				</header>
				<div className="nu-print-body">
					<div className="nu-print-techniques" role="radiogroup" aria-label={t('fx.superRiso.technique')}>
						{TECHNIQUES.map(x => (
							<button key={x.id} type="button" role="radio" aria-checked={x.id === technique} onClick={() => dispatch({ type: 'SET_SUPER_RISO', payload: { technique: x.id } })}>
								<i><Icon name={x.face} /></i>{t(`fx.superRiso.technique.${x.id}`)}
							</button>
						))}
					</div>
					{/* Of each technique, its own: a colour being chosen in one is not of the next. */}
					<SuperRisoControls key={technique} dark={dark} muted={!!waiting} isNew />
				</div>
				{/* A way out, and not a setting: the drawing goes on in the Lab, as from «Llevar a…» (export/TakeTo.tsx). */}
				<footer><button type="button" aria-description={t('take.lab.opens')} onClick={toLab}>{t('topbar.export.printOpen')}<Icon name="export" size={16} /></button></footer>
			</section>
		</div>
	);
}
