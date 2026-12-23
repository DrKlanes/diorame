import { DiModal } from './DiModal';
import { useTranslation } from '../../../i18n';
import { cancelPendingQuestion, usePendingQuestion } from '../../../utils/pendingWork';

// Something is about to take the place of the last session's unsaved drawing (v3.32.9, utils/pendingWork.ts).
export function PendingWorkDialog({ dark, onRestore }: { dark: boolean; onRestore: () => void }) {
	const { t } = useTranslation();
	const question = usePendingQuestion();
	const discard = () => {
		cancelPendingQuestion();
		question?.go();
	};
	return (
		<DiModal open={question !== null} onClose={cancelPendingQuestion} variant="alert" size="md" dark={dark}>
			<DiModal.Header title={t('modal.pendingWork.title')} />
			<DiModal.Body>{t('modal.pendingWork.body')}</DiModal.Body>
			<DiModal.Footer>
				<DiModal.TertiaryAction cancel onClick={cancelPendingQuestion}>{t('modal.pendingWork.cancel')}</DiModal.TertiaryAction>
				<DiModal.SecondaryAction onClick={discard}>{t('modal.pendingWork.discard')}</DiModal.SecondaryAction>
				<DiModal.PrimaryAction onClick={onRestore}>{t('modal.pendingWork.restore')}</DiModal.PrimaryAction>
			</DiModal.Footer>
		</DiModal>
	);
}
