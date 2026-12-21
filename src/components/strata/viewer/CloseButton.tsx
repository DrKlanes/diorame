// The round X of the viewer and of «Enviar al móvil» (v3.31.65): one button for the viewer's bar, the card that sends,
// its window and the notice that a part of the app could not be loaded.
import { forwardRef, type CSSProperties } from 'react';
import { Ico } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import { ROUND } from './viewerStyles';

export const CloseButton = forwardRef<HTMLButtonElement, { onClick: () => void; style?: CSSProperties }>(function CloseButton({ onClick, style }, ref) {
	const { t } = useTranslation();
	return (
		<button ref={ref} type="button" aria-label={t('viewer.close')} title={t('viewer.close')} onClick={onClick} style={style ? { ...ROUND, ...style } : ROUND}>
			<Ico name="x" size={20} />
		</button>
	);
});
