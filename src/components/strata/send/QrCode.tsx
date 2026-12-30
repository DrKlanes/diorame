// The QR code of «Enviar al móvil», with Diorame's logo in the middle.
import { useMemo } from 'react';
import logoImg from '../../../assets/logo-symbol-ui.png';
import { RADIUS, T } from '../../../design-system/tokens';
import { qrCode } from '../../../utils/qrCode';
import { worn } from '../viewer/look';

/** The hole and the logo inside it, in modules. The logo is 360 × 230. */
const HOLE = { w: 11, h: 9 } as const;
const LOGO = { w: 10, h: 10 * 230 / 360 } as const;

export function QrCode({ text, label }: { text: string; label: string }) {
	const dress = worn(), { image, hole, w, h } = dress?.QR_LOGO ?? { image: logoImg, hole: HOLE, ...LOGO };
	const { size, d } = useMemo(() => qrCode(text, hole), [text, hole]);
	const drawn = (
		<>
			<path d={d} fill="#000" shapeRendering="crispEdges" />
			<image href={image} x={(size - w) / 2} y={(size - h) / 2} width={w} height={h} />
		</>
	);
	if (dress) return <dress.Code size={size} label={label}>{drawn}</dress.Code>;
	return (
		// Black on white in both themes: what a camera reads best.
		<svg role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} style={{ alignSelf: 'center', width: '100%', maxWidth: 264, borderRadius: RADIUS.panel, background: T.white }}>
			{drawn}
		</svg>
	);
}
