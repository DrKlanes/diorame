// The little owl: a closed drawing, not a pictogram (docs/pictogramas.md). It is only where there is nothing to decide nor to lose: an
// empty gallery, «Más», the end of the tour and the progress of a video. Never two at once, nor under 32 px.

const LINE = 'M18.4 3.7C16.2 2.6 14 3.4 12.8 5.2C11.4 2.9 8.6 2.3 6.8 4.2C4.7 6.5 5 9.6 7.1 11.8C9.6 14.6 14 14.6 16.6 11.4C17.6 10.2 18.2 9 18.6 7.6C19 10.6 19.8 13.4 19.3 16.9C17.7 18.2 16 17.9 14.6 16.9C12.9 18.9 10.5 18.9 8.8 17.2C7 18.4 4.4 17.9 3.1 15.7C4.6 13.9 5.5 12 5.75 9.75';
const FACE = 'M10.31 8.06C10 8.52 9.25 8.55 8.64 8.13C8.02 7.7 7.71 7.08 8.09 6.54C8.4 6.08 9.12 6.09 9.74 6.52C10.35 6.94 10.63 7.61 10.31 8.06ZM16.1 6.44C16.41 6.86 16.22 7.54 15.67 7.96C15.13 8.37 14.49 8.46 14.1 7.96C13.79 7.54 14 6.9 14.55 6.48C15.1 6.06 15.78 6.03 16.1 6.44ZM13.21 9.99C13.14 10.62 12.76 11.09 12.36 11.04C11.97 10.99 11.69 10.57 11.79 9.81C11.86 9.18 12.24 8.77 12.63 8.82C13.03 8.86 13.29 9.36 13.21 9.99Z';
const SHADOW = 'M6.1 21.4C6.1 20.52 8.68 20.44 10.6 20.48C13.41 20.6 14.7 20.92 14.7 21.5C14.27 22.2 12.12 22.28 10.4 22.28C7.82 22.28 6.1 21.96 6.1 21.4Z';

/** `floats`: up and down, with its shadow lighter as it rises (owl.css). Two pictures, so that only the compositor moves them. */
export function Owl({ size, floats }: { size: 48 | 56 | 72; floats?: boolean }) {
	return (
		<span className="nu-owl" data-floats={floats || undefined} style={{ width: size, height: size }} aria-hidden="true">
			<svg viewBox="0 0 24 24"><path d={SHADOW} /></svg>
			<svg viewBox="0 0 24 24"><path className="nu-owl-line" d={LINE} /><path d={FACE} /></svg>
		</span>
	);
}
