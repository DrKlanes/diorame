// The icons of the new interface, each one a line and what is solid in it. The line says what it is; the dot, where it is or how much
// there is. They come out of tools/pictogramas (docs/pictogramas.md): none is drawn here.
import PICTOGRAMS from './pictograms.json';

export type GlyphName = keyof typeof PICTOGRAMS;

export function Glyph({ name }: { name: GlyphName }) {
	const { line, solid } = PICTOGRAMS[name];
	return (
		<>
			{line && <path className="nu-line" d={line} />}
			{solid && <path className="nu-solid" d={solid} />}
		</>
	);
}

export function Icon({ name, size = 22 }: { name: GlyphName; size?: number }) {
	return <svg className={size < 20 ? 'nu-icon nu-small' : 'nu-icon'} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><Glyph name={name} /></svg>;
}
