import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { EnhancedTooltip } from '../ui/enhanced-tooltip';

/**
 * Around a button that can be off: says why while it is. A button that is off takes no pointer, so its help hangs from
 * this wrapper (as «Centrar vista», viewport/POIPill.tsx); a finger or a Pencil has no hover, and a tap says it in a
 * toast. `reason` null: the button is on, and answers for itself.
 */
export function OffReason({ name, reason, side = 'bottom', children }: {
	/** The button's own name: the first line of the help. */
	name: string;
	reason: string | null;
	side?: 'top' | 'bottom';
	children: ReactNode;
}) {
	return (
		<EnhancedTooltip content={`${name}\n${reason ?? ''}`} side={side} disabled={reason === null}>
			<span
				style={{ display: 'flex' }}
				onPointerUp={reason === null ? undefined : (e) => { if (e.pointerType !== 'mouse') toast(reason, { id: 'off-reason', duration: 3500 }); }}
			>
				{children}
			</span>
		</EnhancedTooltip>
	);
}
