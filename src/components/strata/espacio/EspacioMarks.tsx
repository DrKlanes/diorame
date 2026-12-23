import React from 'react';
import { Ico } from '../../../design-system';
import { T, TYPE, dk } from '../../../design-system/tokens';
import type { AppState } from '../../../types/strataTypes';

// The small marks of «Espacio», both on the layer's number: the numbers are the one thing of the window that never
// piles up (they move apart along the rail when layers stand together), so what hangs from them reads always.
// The eye to its left is pressed: it hides or shows that layer without going to it. The letter on its rim informs:
// it tells a gradient or a fade from flat colour.

/** The eye's touch target, to the left of the number, where nothing else stands. */
export const EYE = { w: 28, h: 20, gap: 11 } as const;

/** What only some layers are. An empty layer shows by its outline and flat colour is the rule: neither has a mark. */
export type ColourKind = 'gradient' | 'fade';

export function colourKind(state: Pick<AppState, 'layerRenderModes' | 'layerGradParams'>, index: number, inked: boolean): ColourKind | null {
	if (!inked || state.layerRenderModes[index] !== 'grad') return null;
	return state.layerGradParams[index]?.gradType === 'fade' ? 'fade' : 'gradient';
}

/** One size for every mark, whatever its letter: half the number's, which is what is pressed. */
const MARK = { w: 11, h: 10 } as const;

/** The label of the layer list (LayerRow), cut down to the mode's initial, on the rim of the layer's number. */
export function KindMark({ dark, name, style }: { dark: boolean; name: string; style: React.CSSProperties }) {
	const wash = dk(dark, T.purple10, T.purple20) as string;
	return (
		<span
			aria-hidden="true"
			data-espacio-kind=""
			style={{
				position: 'absolute',
				width: MARK.w,
				height: MARK.h,
				boxSizing: 'border-box',
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'center',
				fontFamily: TYPE.sora,
				fontWeight: 500,
				fontSize: 7,
				lineHeight: 1,
				letterSpacing: '0.3px',
				color: T.purple,
				// The list's wash, on paper: the number's rim and the line to its sheet must not show through it.
				background: `linear-gradient(${wash}, ${wash}), ${dk(dark, T.white, T.panelDarkOpaque)}`,
				borderRadius: 999,
				// A light stroke outside: it keeps the mark's edge over the number.
				boxShadow: `0 0 0 1px ${dk(dark, T.purple20, 'rgba(154, 15, 249, 0.5)')}`,
				// It informs: a press there is the number's.
				pointerEvents: 'none',
				...style,
			}}
		>
			{name.charAt(0).toUpperCase()}
		</span>
	);
}

interface LayerEyeProps {
	dark: boolean;
	hidden: boolean;
	/** What a press does, with the layer's number: its name for a screen reader and its tooltip. */
	label: string;
	style: React.CSSProperties;
	onToggle: () => void;
}

export function LayerEye({ dark, hidden, label, style, onToggle }: LayerEyeProps) {
	return (
		<button
			type="button"
			aria-label={label}
			title={label}
			onClick={onToggle}
			// A press takes no focus (DiActionButton): Tab still reaches it.
			onMouseDown={(e) => e.preventDefault()}
			className="di-espacio-eye"
			style={{
				position: 'absolute',
				width: EYE.w,
				height: EYE.h,
				padding: '0 3px 0 0',
				border: 'none',
				borderRadius: 4,
				background: 'none',
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'flex-end',
				cursor: 'pointer',
				// Ten eyes beside ten numbers: only the one of a layer that is off has weight.
				opacity: hidden ? 1 : 0.55,
				...style,
			}}
		>
			<Ico name={hidden ? 'eye-off' : 'eye'} size={13} color={dk(dark, hidden ? T.dark : T.muted, hidden ? T.textDark : T.textDarkMuted) as string} />
		</button>
	);
}
