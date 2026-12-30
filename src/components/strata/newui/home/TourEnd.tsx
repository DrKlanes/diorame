// The last screen of the tour, in the place of its video (modals/TourModalV2.tsx): the owl of the logo, and seeing it again.
import { useTranslation } from '../../../../i18n';
import { Icon } from '../glyphs';
import { LogoOwl } from '../LogoOwl';

export function TourEnd({ onAgain }: { onAgain: () => void }) {
	const { t } = useTranslation();
	return (
		<div className="nu-tour-end">
			<LogoOwl tall={72} />
			<button type="button" onClick={onAgain} aria-label={t('modal.tour.play')}><Icon name="play" /></button>
		</div>
	);
}
