// What the new interface has only in CINEMA: the cameras in the corner, the view column and the row of the effects. The FX panel is today's, with
// Super Riso alone. The rest is shared with DRAW (NewInterface.tsx).
import './cinema.css';
import { CameraCorner } from './CameraCorner';
import { CinemaViewBar } from './CinemaViewBar';
import { EffectRow } from './EffectRow';

export function CinemaPieces({ dark }: { dark: boolean }) {
	return (
		<>
			<CinemaViewBar dark={dark} />
			<EffectRow />
			<CameraCorner dark={dark} />
		</>
	);
}
