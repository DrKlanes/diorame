import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, type Variants } from 'framer-motion';
import { DiModalContext, DiModalVariant } from './DiModalContext';
import { DiModalBackdrop } from './DiModalBackdrop';
import { useModalBehavior } from './useModalBehavior';
import { DiModalHeader } from './DiModalHeader';
import { DiModalBody } from './DiModalBody';
import { DiModalFooter } from './DiModalFooter';
import { DiModalCloseButton } from './DiModalCloseButton';
import {
	PrimaryAction,
	PrimaryActionLg,
	SecondaryAction,
	SecondaryActionLg,
	DestructiveAction,
	TertiaryAction,
} from './DiModalActions';
import { T, RADIUS, SHADOW, Z_INDEX, dk } from '../../../design-system/tokens';

type DiModalSize = 'sm' | 'md' | 'lg';

const SIZE_MAP: Record<DiModalSize, number> = { sm: 340, md: 440, lg: 680 };

const SPRING: [number, number, number, number] = [0.16, 1, 0.3, 1];

const dialogVariants: Variants = {
	hidden:  { opacity: 0, scale: 0.96, x: '-50%', y: '-50%', transition: { duration: 0.18, ease: 'easeOut'  } },
	visible: { opacity: 1, scale: 1,    x: '-50%', y: '-50%', transition: { duration: 0.22, ease: SPRING     } },
};

const alertVariants: Variants = {
	hidden:  { opacity: 0, scale: 0.96, x: '-50%', y: '-50%', transition: { duration: 0.14, ease: 'easeOut'  } },
	visible: { opacity: 1, scale: 1,    x: '-50%', y: '-50%', transition: { duration: 0.16, ease: SPRING     } },
};

const bannerVariants: Variants = {
	hidden:  { opacity: 0, y: -8, x: '-50%', transition: { duration: 0.15, ease: 'easeOut' } },
	visible: { opacity: 1, y: 0,  x: '-50%', transition: { duration: 0.18, ease: 'easeOut' } },
};

function getVariants(variant: DiModalVariant) {
	if (variant === 'alert')  return alertVariants;
	if (variant === 'banner') return bannerVariants;
	return dialogVariants;
}

type DiModalRootProps = {
	open: boolean;
	onClose: () => void;
	variant?: DiModalVariant;
	size?: DiModalSize;
	/** px, or a CSS length (the gallery: min(1120px, 92vw)) */
	width?: number | string;
	dark: boolean;
	children: React.ReactNode;
};

function DiModalRoot({ open, onClose, variant = 'dialog', size = 'md', width: widthOverride, dark, children }: DiModalRootProps) {
	const panelRef = useRef<HTMLDivElement>(null);
	useModalBehavior({ isOpen: open, onClose, variant, modalRef: panelRef });

	const isBanner = variant === 'banner';
	const width = widthOverride ?? SIZE_MAP[size];
	const bg = dk(dark, T.white, T.panelDarkOpaque) as string;
	const shadow = dk(dark, SHADOW.modal, SHADOW.modalDark) as string;
	const border = dark ? `1px solid ${T.borderDark}` : 'none';

	const panelStyle: React.CSSProperties = isBanner
		? {
			position: 'fixed',
			top: 80,
			left: '50%',
			zIndex: Z_INDEX.toast,
			width,
			background: bg,
			borderRadius: RADIUS.modal,
			boxShadow: shadow,
			border,
			overflow: 'hidden',
		}
		: {
			position: 'fixed',
			top: '50%',
			left: '50%',
			zIndex: Z_INDEX.modal,
			width,
			background: bg,
			borderRadius: RADIUS.modal,
			boxShadow: shadow,
			border,
			overflow: 'hidden',
		};

	return createPortal(
		<DiModalContext.Provider value={{ onClose, dark, variant }}>
			<AnimatePresence>
				{open && variant !== 'banner' && (
					<DiModalBackdrop
						dark={dark}
						onClick={variant !== 'alert' ? onClose : undefined}
					/>
				)}
			</AnimatePresence>
			<AnimatePresence>
				{open && (
					<motion.div
						variants={getVariants(variant)}
						initial="hidden"
						animate="visible"
						exit="hidden"
						role={variant === 'alert' ? 'alertdialog' : 'dialog'}
						aria-modal="true"
						style={panelStyle}
					>
						{/* Focus-trap container. The ref lives here, NOT on the motion.div:
						    AnimatePresence's PopChild reads children.props.ref, and React 18.3
						    installs a warning getter on any element created with a ref, firing
						    "ref is not a prop". display:contents keeps layout/animation identical
						    and querySelectorAll still traverses it for the focus trap. */}
						<div ref={panelRef} style={{ display: 'contents' }}>
							{children}
						</div>
					</motion.div>
				)}
			</AnimatePresence>
		</DiModalContext.Provider>,
		document.body,
	);
}

// DiModal — compound component modal system
// Usage: <DiModal open={...} onClose={...} dark={dark}>
//   <DiModal.Header title="..." />
//   <DiModal.Body>...</DiModal.Body>
//   <DiModal.Footer>
//     <DiModal.SecondaryAction onClick={onClose}>Cancel</DiModal.SecondaryAction>
//     <DiModal.PrimaryAction onClick={onConfirm}>Confirm</DiModal.PrimaryAction>
//   </DiModal.Footer>
// </DiModal>
export const DiModal = Object.assign(DiModalRoot, {
	Header:            DiModalHeader,
	Body:              DiModalBody,
	Footer:            DiModalFooter,
	CloseButton:       DiModalCloseButton,
	PrimaryAction,
	PrimaryActionLg,
	SecondaryAction,
	SecondaryActionLg,
	DestructiveAction,
	TertiaryAction,
});
