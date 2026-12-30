import React, { createContext, useContext, useState } from 'react';
import { DiButton, DiSegmentControl } from '../../../design-system';
import { ExportGroupHeader } from './exportMenuParts';
import { T, TYPE, dk } from '../../../design-system/tokens';
import { isKeyboardFocus } from '../../../utils/inputModality';

// Pieces of the configuration of an export: inside a section with settings everything is a setting, and
// one primary button at the end starts the export, with a summary line under it.

export type ExportChoice<V> = { value: V; label: string; tooltip?: string; disabled?: boolean };
type SettingProps<V> = { label: string; options: ExportChoice<V>[]; value: V; onChange: (v: V) => void };

/** How another panel paints the same pieces: the new interface's «Llevar a…» (newui/export/). Without it, the menu's look. */
export type ExportLook = {
	setting: (props: SettingProps<string | number>) => React.ReactNode;
	helper: (children: React.ReactNode) => React.ReactNode;
	primary: (props: { label: string; summary: string; disabled: boolean; onExport: () => void }) => React.ReactNode;
};
export const ExportLookContext = createContext<ExportLook | null>(null);

/** A setting of a few options: its name and the segments. */
export function ExportSetting<V extends string | number>({ dark, ...props }: SettingProps<V> & { dark: boolean }) {
	const look = useContext(ExportLookContext);
	if (look) return <>{look.setting(props as unknown as SettingProps<string | number>)}</>;
	return (
		<>
			<ExportGroupHeader label={props.label} dark={dark} />
			<div style={{ padding: '2px 10px 6px' }}>
				<DiSegmentControl<V> options={props.options} value={props.value} onChange={props.onChange} dark={dark} small />
			</div>
		</>
	);
}

const helperStyle = (dark: boolean): React.CSSProperties => ({
	fontFamily: TYPE.numericValue.family,
	fontWeight: TYPE.numericValue.weight,
	fontSize: TYPE.numericValue.size,
	color: dk(dark, T.muted, T.textDarkMuted),
	lineHeight: 1.4,
});

/** A helper line (the same tokens as DiSelectorOption's description). */
export function ExportHelper({ dark, children, center }: { dark: boolean; children: React.ReactNode; center?: boolean }) {
	const look = useContext(ExportLookContext);
	if (look) return <>{look.helper(children)}</>;
	return <div style={{ ...helperStyle(dark), padding: '0 10px 6px', textAlign: center ? 'center' : undefined }}>{children}</div>;
}

interface ExportPrimaryProps {
	label: string;
	summary: string;
	disabled?: boolean;
	dark: boolean;
	onExport: () => void;
	/** A second action under the main one («Grabar toma»): outlined instead of filled. */
	secondary?: boolean;
}

/**
 * The single action of a Captura section: DiButton «brand» (the design system's purple fill) at full width, with the
 * summary of what will be written under it. role="option" so the popover's arrow/Tab navigation reaches it.
 */
const PRIMARY_CLASS = "w-full scale-100 hover:scale-100 hover:bg-[#8a0fe0]";
// The colour comes from T.purple (style); the hover wash stays a static class (Tailwind JIT needs literals, as in DiButton).
const SECONDARY_CLASS = "w-full bg-transparent hover:bg-[#9a0ff9]/10";
const SECONDARY_STYLE = { borderColor: T.purple, color: T.purple };

export function ExportPrimary({ label, summary, disabled = false, dark, onExport, secondary = false }: ExportPrimaryProps) {
	const look = useContext(ExportLookContext);
	if (look) return <>{look.primary({ label, summary, disabled, onExport })}</>;
	return (
		<div style={{ padding: '6px 10px 4px' }}>
			<DiButton
				variant={secondary ? 'outline' : 'brand'}
				size="pill"
				role="option"
				aria-disabled={disabled}
				disabled={disabled}
				onClick={onExport}
				onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); }}
				className={secondary ? SECONDARY_CLASS : PRIMARY_CLASS}
				style={secondary ? SECONDARY_STYLE : undefined}
			>
				{label}
			</DiButton>
			<div style={{ ...helperStyle(dark), padding: '6px 0 0', textAlign: 'center' }}>{summary}</div>
		</div>
	);
}

export interface SizeItem {
	id: string;
	title: string;
	description: string;
	disabled: boolean;
}

/** The size: segments up to three options, a list beyond. */
export function ExportSizes({ label, items, value, onChange, dark }: { label: string; items: (SizeItem & { label: string })[]; value: string | null; onChange: (id: string) => void; dark: boolean }) {
	const look = useContext(ExportLookContext);
	if (items.length <= 3 || look) {
		return <ExportSetting<string> label={label} options={items.map(o => ({ value: o.id, label: look ? o.title : o.label, disabled: o.disabled }))} value={value ?? ''} onChange={onChange} dark={dark} />;
	}
	return (
		<>
			<ExportGroupHeader label={label} dark={dark} />
			<ExportSizeList items={items} value={value} onChange={onChange} dark={dark} />
		</>
	);
}

/** Selectable list (radio-like) for more than three sizes: the selected row carries the dot and the purple wash. */
function ExportSizeList({ items, value, onChange, dark }: { items: SizeItem[]; value: string | null; onChange: (id: string) => void; dark: boolean }) {
	return (
		<div role="radiogroup" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
			{items.map(it => <SizeRow key={it.id} item={it} selected={it.id === value} onSelect={() => onChange(it.id)} dark={dark} />)}
		</div>
	);
}

function SizeRow({ item, selected, onSelect, dark }: { item: SizeItem; selected: boolean; onSelect: () => void; dark: boolean }) {
	const [hovered, setHovered] = useState(false);
	const [kbFocus, setKbFocus] = useState(false);
	const hi = (hovered && !item.disabled) || kbFocus;
	return (
		<div
			role="option"
			aria-selected={selected}
			aria-disabled={item.disabled}
			tabIndex={item.disabled ? -1 : 0}
			onClick={() => { if (!item.disabled) onSelect(); }}
			onKeyDown={e => {
				if (item.disabled || (e.key !== 'Enter' && e.key !== ' ')) return;
				e.preventDefault();
				e.stopPropagation();
				onSelect();
			}}
			onFocus={e => setKbFocus(!item.disabled && isKeyboardFocus(e.currentTarget))}
			onBlur={() => setKbFocus(false)}
			onPointerEnter={e => { if (e.pointerType === 'mouse') setHovered(true); }}
			onPointerLeave={() => setHovered(false)}
			style={{
				display: 'flex', alignItems: 'center', gap: 8,
				padding: '6px 10px', borderRadius: 12, outline: 'none', userSelect: 'none',
				cursor: item.disabled ? 'not-allowed' : 'pointer',
				opacity: item.disabled ? 0.4 : 1,
				background: hi ? dk(dark, T.purple10, T.purple20) : 'transparent',
				transition: 'background 0.1s ease',
			}}
		>
			<span aria-hidden style={{
				width: 12, height: 12, borderRadius: '50%', flexShrink: 0, boxSizing: 'border-box',
				border: `1.5px solid ${selected ? T.purple : dk(dark, T.muted, T.textDarkMuted)}`,
				background: selected ? `radial-gradient(circle, ${T.purple} 0 3px, transparent 3.5px)` : 'transparent',
			}} />
			<div>
				<div style={{
					fontFamily: TYPE.controlLabel.family, fontWeight: selected ? 700 : TYPE.controlLabel.weight, fontSize: TYPE.controlLabel.size,
					color: selected ? T.purple : dk(dark, T.dark, T.textDark), lineHeight: 1.3,
				}}>{item.title}</div>
				<div style={helperStyle(dark)}>{item.description}</div>
			</div>
		</div>
	);
}
