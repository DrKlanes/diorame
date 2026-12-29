// The new interface of CINEMA: the cameras in the corner, the view column, and DRAW's file and export pieces. The mode switch and the
// FX panel are today's. In the same file as DRAW's (NewInterface.tsx), downloaded only with the switch on.
import './cinema.css';
import { useEffect } from 'react';
import { useTheme } from '../../../../design-system/useTheme';
import type { ExportPillProps } from '../../topbar/useExportMenu';
import { ExportKey } from '../bar/ExportKey';
import { FileBar } from '../bar/FileBar';
import { watchContacts } from '../press';
import { setTipElement } from '../tip';
import { watchZones } from '../zones';
import { CameraCorner } from './CameraCorner';
import { CinemaViewBar } from './CinemaViewBar';
import { EffectRow } from './EffectRow';

export function CinemaInterface({ onExportSvg }: Pick<ExportPillProps, 'onExportSvg'>) {
	const { dark } = useTheme();
	useEffect(() => {
		const off = [watchContacts(), watchZones()];
		return () => off.forEach(stop => stop());
	}, []);

	return (
		<div className="nu" data-dark={dark || undefined}>
			<CinemaViewBar dark={dark} />
			<EffectRow />
			<CameraCorner dark={dark} />
			<FileBar dark={dark} />
			<ExportKey dark={dark} onExportSvg={onExportSvg} />
			<div ref={setTipElement} className="nu-tip" aria-hidden="true"><i /><span /><b /></div>
		</div>
	);
}
