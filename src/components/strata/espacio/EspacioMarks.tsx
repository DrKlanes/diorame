import React from 'react';
import { Ico } from '../../../design-system';
import { T, TYPE, dk } from '../../../design-system/tokens';
import type { AppState } from '../../../types/strataTypes';

// The small marks of «Espacio». The eye beside a layer's number is pressed: it hides or shows that layer without
// going to it. The tab on a sheet's corner informs: it tells a gradient or a fade from flat colour.

/** The eye's touch target, to the left of the number, where nothing else stands. */
export const EYE = { w: 28, h: 20, gap: 11 } as const;

/** What only some layers are. An empty layer shows by its outline and flat colour is the rule: neither has a tab. */
export type ColourKind = 'gradient' | 'fade';

export function colourKind(state: Pick<AppState, 'layerRenderModes' | 'layerGradParams'>, index: number, inked: boolean): ColourKind | null {
	if (!inked || state.layerRenderModes[index] !== 'grad') return null;
	return state.layerGradParams[index]?.gradType === 'fade' ? 'fade' : 'gradient';
}

/** The tab: the label of the layer list (LayerRow), cut down to the mode's initial and clipped to the sheet's corner. */
export function KindTab({ dark, name }: { dark: boolean; name: string }) {
	const wash = dk(dark, T.purple10, T.purple20) as string;
	return (
		<span
			aria-hidden="true"
			data-espacio-kind=""
			style={{
				position: 'absolute',
				left: '100%',
				top: 3,
				marginLeft: -4,
				fontFamily: TYPE.sora,
				fontWeight: 500,
				// Smaller than the layer's number: the number is what is pressed, the tab only informs.
				fontSize: 8,
				lineHeight: '10px',
				letterSpacing: '0.3px',
				color: T.purple,
				// The list's wash, on paper: the tab stands over the sheets behind, and theirs must not show through it.
				background: `linear-gradient(${wash}, ${wash}), ${dk(dark, T.white, T.panelDarkOpaque)}`,
				padding: '1px 4px',
				borderRadius: 999,
				// A light stroke outside: it keeps the tab's edge over the sheets and the drawings behind.
				boxShadow: `0 0 0 1px ${dk(dark, T.purple20, 'rgba(154, 15, 249, 0.5)')}`,
				// It informs: a press there is for the sheet behind.
				pointerEvents: 'none',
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
