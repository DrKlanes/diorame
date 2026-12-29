import { m } from 'framer-motion';
import { BLUR, veil, Z_INDEX } from '../../../design-system/tokens';

const variants = {
	hidden:  { opacity: 0, transition: { duration: 0.20 } },
	visible: { opacity: 1, transition: { duration: 0.15 } },
};

type DiModalBackdropProps = {
	dark: boolean;
	onClick?: () => void;
};

export function DiModalBackdrop({ dark, onClick }: DiModalBackdropProps) {
	return (
		<m.div
			variants={variants}
			initial="hidden"
			animate="visible"
			exit="hidden"
			onClick={onClick}
			style={{
				position: 'fixed',
				inset: 0,
				zIndex: Z_INDEX.modalBackdrop,
				backgroundColor: veil(dark),
				backdropFilter: BLUR.veil,
				WebkitBackdropFilter: BLUR.veil,
			}}
		/>
	);
}
