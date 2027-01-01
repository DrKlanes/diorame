// The pieces of the viewer, the table and «Enviar al móvil» in the new interface: loose slabs of paper over the picture
// (docs/pictogramas.md). They take the theme from the `data-nu` of the root they are in, which is not always the page's.
import { forwardRef, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import { useTranslation } from '../../../../i18n';
import { frame } from '../home/frame';
import PICTOGRAMS from './pictograms.json';
import { WORDMARK } from './wordmark';
import { WaitingOwl } from '../waiting/Waiting';

export type PictureName = keyof typeof PICTOGRAMS;
type Button = ButtonHTMLAttributes<HTMLButtonElement>;

export function Picture({ name, size = 22 }: { name: PictureName; size?: number }) {
	const { line, solid } = PICTOGRAMS[name];
	return <svg className={size < 20 ? 'nv-picture nv-small' : 'nv-picture'} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">{line && <path className="nv-line" d={line} />}{solid && <path d={solid} />}</svg>;
}

export const Slab = ({ column, ...rest }: { column?: boolean } & HTMLAttributes<HTMLDivElement>) => <div className={column ? 'nv-box nv-slab nv-column' : 'nv-box nv-slab'} {...rest} />;

/** A button with a pictogram: its name, and nothing else. */
export const Key = forwardRef<HTMLButtonElement, { picture: PictureName; label: string } & Button>(function Key({ picture, label, ...rest }, ref) {
	return <button ref={ref} type="button" className="nv-key" aria-label={label} title={label} {...rest}><i /><Picture name={picture} size={picture === 'close' ? 18 : 22} /></button>;
});

/** A button with words. `main`: the one of ink, one in each box. */
export const Act = forwardRef<HTMLButtonElement, { main?: boolean } & Button>(function Act({ main, ...rest }, ref) {
	return <button ref={ref} type="button" className="nv-act" data-main={main || undefined} {...rest} />;
});
export const Acts = (props: HTMLAttributes<HTMLDivElement>) => <div className="nv-acts" {...props} />;

/** Diorame's name, out of its logo. `inRow`: between the slabs of an upright phone, with the same air on both sides. `crowded`: it gives way on a narrow one. */
export const Name = ({ inRow, crowded }: { inRow?: boolean; crowded?: boolean }) => <div aria-hidden="true" className="nv-box nv-name" data-row={inRow || undefined} data-crowded={crowded || undefined} style={{ '--nv-wordmark': WORDMARK } as CSSProperties} />;

/** The paper around the picture and its line of ink. They are over it: nothing cuts the canvas, that on a phone moves all the time. */
export function Surround() {
	const ref = useRef<SVGSVGElement>(null), [box, setBox] = useState<{ w: number; h: number } | null>(null);
	useLayoutEffect(() => {
		const svg = ref.current!, read = () => setBox({ w: svg.clientWidth, h: svg.clientHeight });
		read();
		if (typeof ResizeObserver === 'undefined') return;
		const watch = new ResizeObserver(read);
		watch.observe(svg);
		return () => watch.disconnect();
	}, []);
	const line = box && frame(box.w, box.h, 18);
	return <svg ref={ref} className="nv-surround" aria-hidden="true">{box && line && <><path d={`M-2 -2H${box.w + 2}V${box.h + 2}H-2Z${line}`} /><path d={line} /></>}</svg>;
}

export type Choice = { key: string; picture: PictureName; label: string; on: boolean; toggle: () => void };
/** What is turned on and off, each with its name. */
export const Choices = ({ of, two }: { of: Choice[]; two?: boolean }) => (
	<div className="nv-choices" data-two={two || undefined}>
		{of.map(c => <button key={c.key} type="button" aria-pressed={c.on} onClick={c.toggle}><span><Picture name={c.picture} /></span>{c.label}</button>)}
	</div>
);

const SPREADS = [
	['onTable0', 'viewer.table.spread.tight'], ['onTable1', 'viewer.table.spread.usual'], ['onTable2', 'viewer.table.spread.wide'], ['onTable3', 'viewer.table.spread.widest'],
] as const;
/** How far apart the layers stand on the table. */
export function Spreads({ spread, onPick }: { spread: number; onPick: (spread: number) => void }) {
	const { t } = useTranslation();
	return (
		<div role="group" aria-label={t('viewer.table.spread')} className="nv-spreads">
			<small>{t('viewer.table.spread.brief')}</small>
			<div>{SPREADS.map(([picture, label], i) => <Key key={picture} picture={picture} label={t(label)} aria-pressed={spread === i} onClick={() => onPick(i)} />)}</div>
		</div>
	);
}

type RulerProps = { picture: PictureName; label: string; said: string; min: number; max: number; step: number; value: number; onChange: (value: number) => void };
/** An amount: a ruler of dots. */
export const Ruler = ({ picture, label, said, min, max, step, value, onChange }: RulerProps) => (
	<label className="nv-ruler">
		<Picture name={picture} />
		<input type="range" aria-label={label} aria-valuetext={said} title={label} min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} />
		<span>{said}</span>
	</label>
);

/** What is said over the picture. */
export const Said = (props: HTMLAttributes<HTMLSpanElement>) => <span className="nv-said" {...props} />;
/** The same, of something on its way. */
export const Coming = ({ children }: { children: ReactNode }) => <span role="status" className="nv-said nv-coming"><WaitingOwl side={38} />{children}</span>;

/** Where a card goes: the middle, and in a window shorter than it all of it can be scrolled to. `veil`: with paper over what is behind. */
export const Room = forwardRef<HTMLDivElement, { veil?: boolean } & HTMLAttributes<HTMLDivElement>>(function Room({ veil, ...rest }, ref) {
	return <div ref={ref} className="nv-room" data-veil={veil || undefined} {...rest} />;
});
/** `bare`: with no title. */
export const Card = forwardRef<HTMLDivElement, { bare?: boolean; wide?: boolean } & HTMLAttributes<HTMLDivElement>>(function Card({ bare, wide, ...rest }, ref) {
	return <div ref={ref} className="nv-box nv-card" data-bare={bare || undefined} data-wide={wide || undefined} {...rest} />;
});
export const Head = forwardRef<HTMLButtonElement, { title: ReactNode; onClose?: () => void }>(function Head({ title, onClose }, ref) {
	const { t } = useTranslation();
	return <header><strong>{title}</strong>{onClose && <Key ref={ref} picture="close" label={t('viewer.close')} onClick={onClose} />}</header>;
});

/** How far a drawing has got. */
export const Progress = ({ percent, line, label }: { percent: number; line: string; label: string }) => (
	<div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={line} className="nv-progress">
		<div><div style={{ width: `${percent}%` }} /></div>
		<small>{line}</small>
	</div>
);
