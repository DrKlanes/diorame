// The icons of the new interface: each one is a line and some dots, «line•x y r•x y r». The line says what it is; the dot,
// where it is or how much there is.
const DOT = 1.9;
const GLYPHS = {
	inside: 'M20.5 12A8.5 8.5 0 1 1 3.5 12A8.5 8.5 0 1 1 20.5 12Z•14.2 14.2 3.1',
	behind: 'M17 13.8A6.9 6.9 0 1 1 3.2 13.8A6.9 6.9 0 1 1 17 13.8Z•18.4 5.6 2.8',
	smooth: 'M2.6 14.8L5 8.2L7.4 15.4L9.8 9.2C11.4 5.8 13.2 15.8 16.2 15C18.6 14.3 19.2 10.8 21.4 9.2',
	symmetry: 'M12 3V21•6 12 2.7•18 12 2.7',
	organic: 'M12.3 3.7C16.5 3.3 20.3 6.9 20 11.3C19.8 13.8 20.5 16 17.4 18.8C14.3 21.3 9.7 20.9 6.9 18.7C3.9 16.3 3.3 12.7 4.1 9.5C5.1 5.8 8.6 4.1 12.3 3.7Z•12 12',
	shapes: 'M12 19.5H5.5A1.5 1.5 0 0 1 4 18V6A1.5 1.5 0 0 1 5.5 4.5H18.5A1.5 1.5 0 0 1 20 6V13•18.8 18.6 2.9',
	perfect: 'M6 3.5H18A2.5 2.5 0 0 1 20.5 6V18A2.5 2.5 0 0 1 18 20.5H6A2.5 2.5 0 0 1 3.5 18V6A2.5 2.5 0 0 1 6 3.5Z•12 12 4.2',
	ink: 'M5.5 16C7 9 9.5 6 11.5 8.5C13.5 11 10.5 16.5 13.5 17.3C16 18 18 13 20 7.5•5.2 16.7 2.5',
	cleanInk: 'M5.5 16C7 9 9.5 6 11.5 8.5C13.5 11 10.5 16.5 13.5 17.3C16 18 18 13 20 7.5•5.2 16.7 2.5•20 7.3 1.3',
	tapered: 'M5.5 16C7 9 9.5 6 11.5 8.5C13.5 11 10.5 16.5 13.5 17.3C16 18 18 13 20 7.5•5.2 16.7 1.3•19.9 7.5 1.3•12 12.8 1.9',
	uniform: 'M5 16.7C6.5 9 9.5 6 11.5 8.5C13.5 11 10.5 16.5 13.5 17.3C16 18 18 13 20 7.5',
	lock: 'M7.5 10.5V7.8A4.5 4.5 0 0 1 16.5 7.8V10.5M6.5 10.5H17.5A1.5 1.5 0 0 1 19 12V19A1.5 1.5 0 0 1 17.5 20.5H6.5A1.5 1.5 0 0 1 5 19V12A1.5 1.5 0 0 1 6.5 10.5Z•12 15.5',
	unlock: 'M7.5 10.5V7.8A4.5 4.5 0 0 1 16 6M6.5 10.5H17.5A1.5 1.5 0 0 1 19 12V19A1.5 1.5 0 0 1 17.5 20.5H6.5A1.5 1.5 0 0 1 5 19V12A1.5 1.5 0 0 1 6.5 10.5Z•12 15.5',
	allLayers: 'M12 3.5L20.5 8L12 12.5L3.5 8ZM3.5 12.3L12 16.8L20.5 12.3M3.5 16.5L12 21L20.5 16.5•12 8 1.5',
	otherPalette: 'M21.5 12A5 5 0 1 1 11.5 12A5 5 0 1 1 21.5 12Z•5.5 12 3.6',
	copy: 'M9.5 8.5H18.5A1.5 1.5 0 0 1 20 10V19A1.5 1.5 0 0 1 18.5 20.5H9.5A1.5 1.5 0 0 1 8 19V10A1.5 1.5 0 0 1 9.5 8.5ZM4.5 15V5A1.5 1.5 0 0 1 6 3.5H15•14 14.5 2.3',
	paste: 'M8.5 5H6.5A1.5 1.5 0 0 0 5 6.5V19A1.5 1.5 0 0 0 6.5 20.5H17.5A1.5 1.5 0 0 0 19 19V6.5A1.5 1.5 0 0 0 17.5 5H15.5M9 3.5H15V6.7H9Z•12 13.7 2.6',
	fitFrame: 'M4 4H20V20H4ZM8 12H16M10 9.7L7.7 12L10 14.3M14 9.7L16.3 12L14 14.3',
	fitScreen: 'M3 5H21V19H3ZM7 9.5V7.7H9M17 9.5V7.7H15M7 14.5V16.3H9M17 14.5V16.3H15•12 12 1.9',
} as const;

export type GlyphName = keyof typeof GLYPHS;

export function Glyph({ name }: { name: GlyphName }) {
	const [line, ...dots] = GLYPHS[name].split('•');
	return (
		<>
			<path className="nu-line" d={line} />
			{dots.map(dot => {
				const [cx, cy, r = DOT] = dot.split(' ').map(Number);
				return <circle key={dot} cx={cx} cy={cy} r={r} />;
			})}
		</>
	);
}

export function Icon({ name, size = 22 }: { name: GlyphName; size?: number }) {
	return <svg className="nu-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><Glyph name={name} /></svg>;
}
