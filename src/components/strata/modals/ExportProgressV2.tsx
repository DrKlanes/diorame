import { useState, useEffect, useSyncExternalStore } from 'react';
import { DiModal } from './DiModal';
import { T, TYPE, dk } from '../../../design-system/tokens';
import { Ico } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import { NEW_INTERFACE } from '../../../utils/newInterface';
import type { ExportType } from '../../../types/strataTypes';
import { subscribeGrunge, isExportWaitingForGrunge, cancelGrungeWait } from '../canvas/grungeTexture';
import { subscribeSuperRisoExportWait, isSuperRisoExportWaiting, cancelSuperRisoExportWait } from '../canvas/superRiso/exportWait';

// labelKey resolves to translated string via t() at render time.
const EXPORT_CONFIG: Record<ExportType, { icon: string; labelKey: string }> = {
	png:          { icon: 'camera',  labelKey: 'modal.export.snapshot'     },
	mp4:          { icon: 'record',  labelKey: 'modal.export.animation'    },
	svg:          { icon: NEW_INTERFACE ? 'svg' : 'export',  labelKey: 'modal.export.vector'       },
	svgz:         { icon: NEW_INTERFACE ? 'svg' : 'export',  labelKey: 'modal.export.vector'       },
	'png-sequence': { icon: 'film',  labelKey: 'modal.export.pngSequence'  },
	'gif':          { icon: 'bounce', labelKey: 'modal.export.gif'         },
	// Never shown: the timelapse has its own modal with real progress and Cancel (TimelapseProgressV2, App.tsx).
	'timelapse':    { icon: 'record', labelKey: 'modal.timelapse.title'    },
	// Shown only while Super Riso compiles before the clip starts; then TimelapseProgressV2 (kind 'video') takes over.
	'video':        { icon: 'record', labelKey: 'modal.video.title'        },
};

interface ExportProgressV2Props {
	open:       boolean;
	exportType: ExportType;
	dark:       boolean;
}

export function ExportProgressV2({ open, exportType, dark }: ExportProgressV2Props) {
	const { t } = useTranslation();
	const [progress, setProgress] = useState(0);
	// The export has not started: Super Riso is still compiling (superRiso/exportWait.ts) or the grunge texture is on its way
	// (canvas/grungeTexture.ts). The banner says what it waits for, shows no figure, and offers Cancel (a visible button: on a
	// tablet there is no Esc).
	const waitingSuperRiso = useSyncExternalStore(subscribeSuperRisoExportWait, isSuperRisoExportWaiting);
	const waitingGrunge = useSyncExternalStore(subscribeGrunge, isExportWaitingForGrunge);
	const waiting = waitingSuperRiso || waitingGrunge;

	useEffect(() => {
		if (!open || waiting) {
			setProgress(0);
			return;
		}
		const interval = setInterval(() => {
			setProgress(p => p + (100 - p) * 0.02);
		}, 50);
		return () => clearInterval(interval);
	}, [open, waiting]);

	const { icon, labelKey } = EXPORT_CONFIG[exportType];
	const label      = t(waitingGrunge ? 'fx.texture.grunge.loading' : waiting ? 'modal.export.superRisoWait' : labelKey);
	const muted      = dk(dark, T.muted,  T.textDarkMuted) as string;
	const labelColor = dk(dark, T.dark,   T.textDark)      as string;
	const trackColor = dk(dark, T.border, T.borderDark)    as string;
	const pct        = Math.floor(progress);

	return (
		<DiModal open={open} onClose={() => {}} variant="banner" size="md" dark={dark}>
			<DiModal.Body>
				<div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>

					{/* Blinking icon. Steps, not a fade: a continuous animation makes Chrome present every screen refresh, and each
					    GPU read of the export (one per frame in GIF and PNG sequence) then waits for one (TimelapseProgressV2). */}
					<Ico
						name={icon}
						size={16}
						color={T.purple}
						style={{ animation: 'ico-pulse 1.5s steps(1, end) infinite' }}
					/>

					<span style={{
						fontFamily: TYPE.controlLabel.family,
						fontWeight: TYPE.controlLabel.weight,
						fontSize:   TYPE.controlLabel.size,
						color:      labelColor,
						whiteSpace: 'nowrap',
					}}>
						{label}
					</span>

					<div style={{ flex: 1 }} />

					<div style={{
						width:      80,
						height:     4,
						borderRadius: 2,
						background: trackColor,
						flexShrink: 0,
						overflow:   'hidden',
					}}>
						<div style={{
							height:     '100%',
							width:      waiting ? '100%' : `${pct}%`,
							background: T.purple,
							transition: 'width 100ms ease-out',
							animation:  waiting ? 'ico-pulse 1.5s steps(1, end) infinite' : undefined,
						}} />
					</div>

					<span style={{
						fontFamily:  TYPE.numericValue.family,
						fontWeight:  TYPE.numericValue.weight,
						fontSize:    TYPE.numericValue.size,
						color:       muted,
						width:       32,
						textAlign:   'right' as const,
						flexShrink:  0,
					}}>
						{waiting ? '' : `${pct}%`}
					</span>

				</div>
				{waiting && (
					<div style={{ marginTop: 8, fontFamily: TYPE.numericValue.family, fontSize: TYPE.numericValue.size, color: muted }}>
						{t('modal.export.superRisoWaitHint')}
					</div>
				)}
			</DiModal.Body>
			{waiting && (
				<DiModal.Footer>
					<DiModal.SecondaryAction onClick={waitingGrunge ? cancelGrungeWait : cancelSuperRisoExportWait}>
						{t('modal.timelapse.cancel')}
					</DiModal.SecondaryAction>
				</DiModal.Footer>
			)}
		</DiModal>
	);
}
