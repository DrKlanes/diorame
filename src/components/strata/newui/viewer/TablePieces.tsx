// «Ponerlo en la mesa» in the new interface: the card before the camera and the controls over Android's (table/, where everything
// they do is).
import { forwardRef, type ReactNode, type Ref } from 'react';
import { useTranslation } from '../../../../i18n';
import type { TablePick } from '../../../../utils/tablePick';
import { Act, Acts, Card, Choices, Head, Key, Room, Ruler, Said, Slab, Spreads, type PictureName } from './pieces';

const CHOICES = [
	{ key: 'grunge', picture: 'grunge', label: 'fx.texture.grunge.label' },
	{ key: 'particles', picture: 'particles', label: 'fx.atmosphere.particles.label' },
	{ key: 'wiggle', picture: 'wiggle', label: 'fx.atmosphere.stopMotion.label' },
	{ key: 'ink', picture: 'livingInk', label: 'fx.atmosphere.livingInk.label' },
	{ key: 'shadow', picture: 'shadow', label: 'viewer.table.fx.shadow' },
	{ key: 'marks', picture: 'marks', label: 'viewer.table.fx.marks' },
] as const satisfies readonly { key: keyof TablePick; picture: PictureName; label: string }[];

type PickProps = { pick: TablePick; onPick: (pick: TablePick) => void; walks: boolean; control?: boolean; two?: boolean };
/** What goes to the table, on or off. As in table/TableFxButtons.tsx. */
function TableChoices({ pick, onPick, walks, control, two }: PickProps) {
	const { t } = useTranslation();
	return <Choices two={two} of={CHOICES.filter(c => c.key !== 'ink' || walks).map(c => ({
		key: c.key, picture: c.picture, label: t(control && c.key === 'marks' ? 'viewer.table.fx.marksApple' : c.label), on: pick[c.key] === true, toggle: () => onPick({ ...pick, [c.key]: !pick[c.key] }),
	}))} />;
}

type TableCardProps = Omit<PickProps, 'two'> & {
	title: string; onClose?: () => void;
	/** What went wrong, under the title. */
	failed: string | null;
	/** What to do next, and the button that does it. Null while it is being made. */
	where: string | null; main: { name: string; ready: boolean; onAct: () => void } | null;
	/** What stands in the place of the button when there is nothing to open. */
	instead: ReactNode;
	onJustLook?: () => void; note: string | null;
	settings: { open: boolean; onToggle: () => void; layered: boolean } | null;
	/** A phone on its side has no height for the settings under the rest: they go beside it. */
	beside: boolean;
};
export const TableCard = forwardRef<HTMLDivElement, TableCardProps>(function TableCard({ title, onClose, failed, where, main, instead, onJustLook, note, settings, beside, ...choices }, ref) {
	const { t } = useTranslation();
	const { pick, onPick } = choices, open = settings?.open;
	const foot = note && <small>{note}</small>;
	return (
		<Room veil ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('viewer.table.button')}>
			<Card wide={beside}>
				<Head title={<span role={failed ? undefined : 'status'}>{title}</span>} onClose={onClose} />
				<div className="nv-halves" data-beside={beside || undefined}>
					<div>
						{failed && <p role="alert">{failed}</p>}
						{where && <p>{where}</p>}
						{instead}
						{(main || settings || onJustLook) && (
							<Acts>
								{main && <Act main className="nv-act nv-whole" disabled={!main.ready} onClick={main.onAct}><span role="status">{main.name}</span></Act>}
								{settings && <Act aria-expanded={settings.open} onClick={settings.onToggle}>{t('viewer.table.settings')}</Act>}
								{onJustLook && <Act onClick={onJustLook}>{t('viewer.table.justLook')}</Act>}
							</Acts>
						)}
						{(beside || !open) && foot}
					</div>
					{open && (
						<div>
							<div className="nv-tuning">
								<div role="group" aria-label={t('viewer.fx')}><TableChoices two {...choices} /></div>
								{settings?.layered && <Spreads spread={pick.spread} onPick={spread => onPick({ ...pick, spread })} />}
							</div>
							{!beside && foot}
						</div>
					)}
				</div>
			</Card>
		</Room>
	);
});

type ElsewhereProps = { said: string; go: string | null; copy: string; onCopy: () => void; failed: string | null; foot: string };
/** The same link, in the browser that can. */
export function Elsewhere({ said, go, copy, onCopy, failed, foot }: ElsewhereProps) {
	const { t } = useTranslation();
	return (
		<>
			<p>{said}</p>
			<Acts>
				{go && <a className="nv-act nv-whole" data-main="true" href={go}>{t('viewer.table.elsewhere.go')}</a>}
				<Act main={!go} className="nv-act nv-whole" onClick={onCopy}><span aria-live="polite">{copy}</span></Act>
			</Acts>
			{failed && <p role="alert">{failed}</p>}
			<small>{foot}</small>
		</>
	);
}

/** While the part of the app that makes it loads. */
export function TableComing() {
	const { t } = useTranslation();
	return <Room veil><div style={{ margin: 'auto' }}><Said role="status">{t('viewer.table.making')}</Said></div></Room>;
}

type Amount = { said: string; value: number; onChange: (value: number) => void };
type CameraControlsProps = Omit<PickProps, 'two' | 'control'> & {
	inner: Ref<HTMLDivElement>; short: boolean; bare: boolean;
	/** What is said over the camera; null once it has been read. */
	hint: string | null; adrift: boolean;
	placed: boolean; there: boolean;
	size: Amount; spread: Amount | null;
	more: boolean; onMore: () => void; fxOpen: boolean; onFxOpen: () => void;
	onDrop: () => void; onAgain: () => void; onExit: () => void;
};
/** Over Android's camera: solid, with nothing blurred behind. */
export function CameraControls({ inner, short, bare, hint, adrift, placed, there, size, spread, more, onMore, fxOpen, onFxOpen, onDrop, onAgain, onExit, ...choices }: CameraControlsProps) {
	const { t } = useTranslation();
	return (
		<div className="nv-camera">
			<div ref={inner} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />
			{!bare && (
				<>
					<div className="nv-slabs">
						<Slab><Key picture="close" label={t('viewer.close')} onClick={onExit} /></Slab>
						<u />
						<Slab>
							{placed && spread && <Key picture="onTable1" label={t('viewer.table.spread')} aria-expanded={more} onClick={onMore} />}
							<Key picture="EFFECTS" label={t('viewer.fx')} aria-expanded={fxOpen} onClick={onFxOpen} />
						</Slab>
					</div>
					<div className="nv-foot">
						{hint && !(short && fxOpen) && <Said role="status">{hint}</Said>}
						{(placed || there) && (
							<div className="nv-box nv-look">
								{placed && more && spread && <Ruler picture="onTable1" label={t('viewer.table.spread')} said={spread.said} min={0} max={2} step={0.01} value={Math.min(2, spread.value)} onChange={spread.onChange} />}
								{placed && <Ruler picture="DISTANCE" label={t('viewer.table.size')} said={size.said} min={0.1} max={2} step={0.01} value={Math.min(2, size.value)} onChange={size.onChange} />}
								<Acts>{there ? <Act main onClick={onDrop}>{t('viewer.table.drop')}</Act> : <Act onClick={onAgain}>{t('viewer.table.again')}</Act>}</Acts>
							</div>
						)}
					</div>
					{/* After the controls below: in a low window it is over them */}
					{fxOpen && <div className="nv-box nv-sheet"><TableChoices two={short} {...choices} /></div>}
				</>
			)}
			{/* The phone got lost with the controls put away: said all the same */}
			{bare && adrift && hint && <div className="nv-foot"><Said role="status">{hint}</Said></div>}
		</div>
	);
}
