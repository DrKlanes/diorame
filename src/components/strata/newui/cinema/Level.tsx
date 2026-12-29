// How much there is of something, as an arc around its icon: what is filled, and the mark that is dragged. `share`: 0 to 1.
const FROM = 135, SWEEP = 270;
const at = (r: number, share: number) => { const a = (FROM + SWEEP * share) * Math.PI / 180; return { x: Math.cos(a) * r, y: Math.sin(a) * r }; };
const arc = (r: number, share: number) => { const a = at(r, 0), b = at(r, share); return `M${a.x.toFixed(2)} ${a.y.toFixed(2)}A${r} ${r} 0 ${share * SWEEP > 180 ? 1 : 0} 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`; };

/** `arrows`: the mark still says that it moves, until it has been dragged once. */
export function Level({ r, share, mark, arrows }: { r: number; share: number; mark: number; arrows?: boolean }) {
	const { x, y } = at(r, share);
	return (
		<g className="nu-level">
			<path d={arc(r, 1)} className="nu-level-track" />
			{share > .004 && <path d={arc(r, share)} />}
			{arrows ? (
				<g transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(FROM + SWEEP * share + 90).toFixed(1)})`}>
					<rect className="nu-level-mark" x={-10} y={-5.5} width={20} height={11} rx={5.5} />
					<path className="nu-level-arrows" d="M-3 -2.8L-6 0L-3 2.8M3 -2.8L6 0L3 2.8" />
				</g>
			) : <circle className="nu-level-mark" cx={x} cy={y} r={mark} />}
		</g>
	);
}

/** The steps of something that has a few, as dots. `isOne`: they are not an amount, only one of them is chosen. */
export function Steps({ r, of, on, isOne }: { r: number; of: number; on: number; isOne?: boolean }) {
	return <g className="nu-level">{Array.from({ length: of }, (_, i) => { const { x, y } = at(r, .5 + (i - (of - 1) / 2) * .16); return <circle key={i} className="nu-level-mark" cx={x} cy={y} r={(isOne ? i === on - 1 : i < on) ? 2.3 : 1} />; })}</g>;
}
