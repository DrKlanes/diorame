// The settings of an export as «Llevar a…» paints them: each option is its name after a dot, large when it is the one; and at the foot
// of the panel, what will be written and the one button that writes it. The sections are today's (topbar/), with these pieces.
import { createPortal } from 'react-dom';
import type { ExportLook } from '../../topbar/exportConfigParts';

/** `foot`: where the summary and the button go. */
export const lookAt = (foot: HTMLElement | null): ExportLook => ({
	setting: ({ label, options, value, onChange }) => (
		<div className="nu-set" role="radiogroup" aria-label={label}>
			<small>{label}</small>
			<div>
				{options.map(o => (
					<button key={o.value} type="button" role="radio" aria-checked={o.value === value} disabled={o.disabled} data-says={o.tooltip} onClick={() => { if (o.value !== value) onChange(o.value); }}>{o.label}</button>
				))}
			</div>
		</div>
	),
	helper: children => <p>{children}</p>,
	primary: ({ label, summary, disabled, onExport }) => foot && createPortal(
		<>
			<p data-off={disabled || undefined}>{summary}</p>
			<button type="button" className="nu-do" disabled={disabled} onClick={onExport}>{label}</button>
		</>, foot),
});
