// The loaded ink as the interface shows it: flat, gradient or fade, with the gradient of the layer. The same sums as the canvas
// (canvas/light.ts): light at one end, the colour in the middle, dark at the other; fade, to its floor.
import { GRADIENT_DEFAULTS } from '../../../constants/palette';
import { getVibrantVariant } from '../../../utils/colorUtils';
import type { LayerGradParams } from '../../../types/strataTypes';
import { useStrata } from '../StrataContext';

export type Finish = 'flat' | 'gradient' | 'fade';
export const FINISHES: Finish[] = ['flat', 'gradient', 'fade'];

export function useInk() {
	const { state } = useStrata();
	const { angle, intensity, gradType, whole = false, radial = false, lightX = 0, lightY = 0 }: LayerGradParams = state.layerGradParams[state.currentLayerIndex] ?? GRADIENT_DEFAULTS;
	const finish: Finish = state.paletteMode === 'flat' ? 'flat' : gradType === 'fade' ? 'fade' : 'gradient';
	return { color: state.palette[state.currentColorIndex] ?? state.palette[0], angle, intensity, gradType, whole, radial, lightX, lightY, finish };
}
export type Ink = ReturnType<typeof useInk>;

type Stop = [at: number, color: string, opacity: number];
function stops({ color, intensity }: Ink, finish: Finish, floor = 1 - (.2 + intensity * .8)): Stop[] {
	if (finish === 'flat') return [[0, color, 1], [1, color, 1]];
	if (finish === 'fade') return [[0, color, 1], [1, color, Math.max(0, floor)]];
	return [[0, getVibrantVariant(color, intensity, 'light'), 1], [.5, color, 1], [1, getVibrantVariant(color, intensity, 'dark'), 1]];
}

function Gradient({ id, ink, finish, floor }: { id: string; ink: Ink; finish: Finish; floor?: number }) {
	const a = ink.angle * Math.PI / 180, x = Math.cos(a) / 2, y = Math.sin(a) / 2;
	const marks = stops(ink, finish, floor).map(([at, color, opacity]) => <stop key={at} offset={at} stopColor={color} stopOpacity={opacity} />);
	return ink.radial
		? <radialGradient id={id} cx={.5} cy={.5} r={.5} fx={.5 + ink.lightX / 2} fy={.5 + ink.lightY / 2}>{marks}</radialGradient>
		: <linearGradient id={id} x1={.5 - x} y1={.5 - y} x2={.5 + x} y2={.5 + y}>{marks}</linearGradient>;
}

/** The paints every piece shares: url(#nu-ink), one per finish, and the chequer that shows through a fade. */
export function InkDefs({ ink }: { ink: Ink }) {
	return (
		<svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
			<defs>
				<Gradient id="nu-ink" ink={ink} finish={ink.finish} />
				{FINISHES.map(finish => <Gradient key={finish} id={`nu-ink-${finish}`} ink={ink} finish={finish} floor={0} />)}
				<pattern id="nu-chequer" width="8" height="8" patternUnits="userSpaceOnUse">
					<path fill="#fff" d="M0 0H8V8H0Z" />
					<path fill="#b9bdb9" d="M0 0H4V4H0ZM4 4H8V8H4Z" />
				</pattern>
			</defs>
		</svg>
	);
}
