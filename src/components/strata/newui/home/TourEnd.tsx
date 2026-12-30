// The last screen of the tour, in the place of its video (modals/TourModalV2.tsx): the owl, and seeing it again.
import { useTranslation } from '../../../../i18n';
import { Icon } from '../glyphs';
import { Owl } from '../Owl';

export function TourEnd({ onAgain }: { onAgain: () => void }) {
	const { t } = useTranslation();
	return (
		<div className="nu-tour-end">
			<Owl size={72} />
			<button type="button" onClick={onAgain} aria-label={t('modal.tour.play')}><Icon name="play" /></button>
		</div>
	);
}
