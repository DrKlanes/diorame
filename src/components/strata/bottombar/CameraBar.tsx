import { DiPill, DiVSep } from '../../../design-system';
import { useIsCameraBarCompact } from '../../../hooks/useIsCameraBarCompact';
import { CameraPresetsZone } from './CameraPresetsZone';
import { CameraSpeedZone } from './CameraSpeedZone';
import { CameraSlidersZone } from './CameraSlidersZone';

interface CameraBarProps { dark: boolean; }

export function CameraBar({ dark }: CameraBarProps) {
	const isCompact = useIsCameraBarCompact();

	// The view pill (Formato, «Centrar vista», «Espacio») is not in the bar: it sits bottom left (ControlsV2).
	if (isCompact) {
		return (
			<div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
				<DiPill dark={dark} height={40} padding="0 12px" gap={8}>
					<CameraSlidersZone dark={dark} />
				</DiPill>
				<DiPill dark={dark} height={40} padding="0 6px" gap={2}>
					<CameraPresetsZone dark={dark} />
					<DiVSep dark={dark} tall />
					<CameraSpeedZone dark={dark} />
				</DiPill>
			</div>
		);
	}

	return (
		<DiPill dark={dark} height={40} padding="0 6px" gap={2}>
			<CameraPresetsZone dark={dark} />
			<DiVSep dark={dark} tall />
			<CameraSpeedZone dark={dark} />
			<DiVSep dark={dark} tall />
			<CameraSlidersZone dark={dark} />
		</DiPill>
	);
}
