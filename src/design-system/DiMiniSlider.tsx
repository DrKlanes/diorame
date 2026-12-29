import type React from 'react';
import { T, TYPE, dk } from './tokens';

interface DiMiniSliderProps {
	value: number;
	onChange: (value: number) => void;
	min?: number;
	max?: number;
	step?: number;
	dark: boolean;
	width?: number | string;
	label?: string;
	formattedValue?: string;
	/** Its name for a screen reader, where no `label` is on screen. */
	ariaLabel?: string;
	disabled?: boolean;
	/** A value marked on the track, such as the usual one. */
	mark?: number;
}

export function DiMiniSlider({
	value,
	onChange,
	min = 0,
	max = 100,
	step = 1,
	dark,
	width = '100%',
	label,
	formattedValue,
	ariaLabel,
	disabled = false,
	mark,
}: DiMiniSliderProps) {
	const pctOf = (v: number) => ((v - min) / (max - min)) * 100;
	const pct = pctOf(value), steps = Math.round((max - min) / step) + 1;

	return (
		// Where it is and in how many steps, for whoever draws it in dots (newui/cinema/print.css).
		<div data-slider style={{ '--di-at': pct / 100, '--di-n': Math.min(steps, 12), width, display: 'flex', flexDirection: 'column', gap: 3, opacity: disabled ? 0.4 : 1 } as React.CSSProperties}>
			{(label || formattedValue) && (
				<div style={{
					display: 'flex',
					justifyContent: 'space-between',
					alignItems: 'center',
					fontSize: TYPE.controlLabel.size,
					fontFamily: TYPE.controlLabel.family,
				}}>
					{label && (
						<span style={{ color: dk(dark, T.muted, T.textDarkSubtle), fontWeight: TYPE.controlLabel.weight }}>
							{label}
						</span>
					)}
					{formattedValue && (
						<span style={{ color: T.purple, fontWeight: TYPE.numericValue.weight, fontFamily: TYPE.numericValue.family, fontSize: TYPE.numericValue.size }}>
							{formattedValue}
						</span>
					)}
				</div>
			)}
			<div style={{ position: 'relative', height: 14 }}>
				<div style={{
					position: 'absolute',
					top: 5,
					left: 0,
					right: 0,
					height: 4,
					borderRadius: 2,
					backgroundColor: dk(dark, T.light, T.trackDark),
				}} />
				<div style={{
					position: 'absolute',
					top: 5,
					left: 0,
					width: `${pct}%`,
					height: 4,
					borderRadius: 2,
					background: `linear-gradient(to right, ${T.purple10}, ${T.purple})`,
					pointerEvents: 'none',
				}} />
				{mark !== undefined && (
					<div style={{
						position: 'absolute',
						top: 2,
						left: `calc(${pctOf(mark)}% - 1px)`,
						width: 2,
						height: 10,
						borderRadius: 1,
						backgroundColor: dk(dark, T.dark, T.textDark),
						opacity: 0.5,
						pointerEvents: 'none',
					}} />
				)}
				<div style={{
					position: 'absolute',
					top: 0,
					left: `calc(${pct}% - 7px)`,
					width: 14,
					height: 14,
					borderRadius: '50%',
					backgroundColor: dk(dark, T.dark, T.textDark),
					pointerEvents: 'none',
					boxShadow: '0 1px 4px rgba(0,0,0,0.2)',
				}} />
				{/* Native input (invisible, handles interaction) */}
				<input
					type="range"
					className="di-mini-range"
					aria-label={ariaLabel ?? label}
					aria-valuetext={formattedValue}
					min={min}
					max={max}
					step={step}
					value={value}
					disabled={disabled}
					onChange={e => onChange(parseFloat(e.target.value))}
					style={{
						position: 'absolute',
						// Larger than what is drawn: 14 px is little for a finger. Upwards goes over its own label.
						top: -12,
						left: -7,
						opacity: 0,
						cursor: disabled ? 'not-allowed' : 'pointer',
						width: 'calc(100% + 14px)',
						height: 34,
						margin: 0,
						background: 'transparent',
					}}
				/>
			</div>
		</div>
	);
}
