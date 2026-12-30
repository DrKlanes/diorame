import { memo } from 'react';
import { COLOR_NAME_KEYS } from '../../../constants/palette';
import { useTranslation } from '../../../i18n';
import { PLACES, swatchPath } from './fan';

/** A colour this close to the material of the piece would be lost on it: it gets an edge. */
function faint(hex: string, dark: boolean): boolean {
	const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
	const light = r * .3 + g * .59 + b * .11;
	return dark ? light < 58 : light > 222;
}

const SHAPES = Array.from({ length: 24 }, (_, place) => swatchPath(place));

/** The twenty-four colours, each in its place of the fan and with the cut of that place. Their position and size are painted by hand (Palette.tsx). */
export const Swatches = memo(function Swatches({ palette, paletteId, current, dark }: {
	palette: string[]; paletteId: 'primary' | 'alternative'; current: number; dark: boolean;
}) {
	const { t } = useTranslation();
	return (
		<g className="nu-swatches">
			{PLACES[paletteId].map((index, place) => {
				const color = palette[index], nameKey = COLOR_NAME_KEYS.get(color);
				return (
					<g key={place} role="button" tabIndex={0} data-place={place} aria-label={nameKey ? t(nameKey) : color} aria-pressed={index === current}>
						<circle className="nu-reach" />
						<path className="nu-ring" d={SHAPES[place]} />
						<path className={faint(color, dark) ? 'nu-dot nu-faint' : 'nu-dot'} d={SHAPES[place]} fill={color} />
					</g>
				);
			})}
		</g>
	);
});
