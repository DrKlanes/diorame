// What the new interface has only in CINEMA: the cameras in the corner, the view column and the row of the effects, with
// the settings of its Super Riso. The rest is shared with DRAW (NewInterface.tsx).
import { useCallback, useState } from 'react';
import './cinema.css';
import { CameraCorner } from './CameraCorner';
import { CinemaViewBar } from './CinemaViewBar';
import { EffectRow } from './EffectRow';
import { PrintSettings } from './PrintSettings';

export function CinemaPieces({ dark }: { dark: boolean }) {
	const [isPrintOpen, setPrintOpen] = useState(false), closePrint = useCallback(() => setPrintOpen(false), [setPrintOpen]);
	return (
		<>
			<CinemaViewBar dark={dark} />
			<EffectRow print={{ isOpen: isPrintOpen, toggle: () => setPrintOpen(is => !is) }} />
			{isPrintOpen && <PrintSettings dark={dark} onClose={closePrint} />}
			<CameraCorner dark={dark} />
		</>
	);
}
