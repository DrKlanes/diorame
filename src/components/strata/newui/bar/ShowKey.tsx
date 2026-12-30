// With everything hidden, the one button that brings it back. In the place of viewport/ShowUIButton.tsx.
import { useEffect, useRef } from 'react';
import { useTheme } from '../../../../design-system/useTheme';
import { useTranslation } from '../../../../i18n';
import { useStrata } from '../../StrataContext';
import { Icon } from '../glyphs';
import { watchContacts } from '../press';
import { setTipElement } from '../tip';
import { usePiece } from './usePiece';

export function ShowKey() {
	const { dispatch } = useStrata();
	const { dark } = useTheme();
	const { t } = useTranslation();
	const root = useRef<HTMLDivElement>(null), name = t('viewport.showUi');
	useEffect(watchContacts, []);
	usePiece(root, 'left', { show: { tip: { text: name }, act: () => dispatch({ type: 'TOGGLE_UI' }) } });
	return (
		<div className="nu" data-dark={dark || undefined}>
			<div ref={root} className="nu-piece nu-show">
				<div data-part><button type="button" className="nu-key" data-key="show" aria-label={name}><Icon name="eye" /></button></div>
			</div>
			<div ref={setTipElement} className="nu-tip" aria-hidden="true"><i /><span /><b /></div>
		</div>
	);
}
