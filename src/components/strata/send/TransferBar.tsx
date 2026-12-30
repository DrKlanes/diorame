// «Enviar al móvil»: how far the drawing has got, and how long is left. The same on both sides.
import { useEffect, useState } from 'react';
import { useTranslation } from '../../../i18n';
import { RADIUS, T } from '../../../design-system/tokens';
import { SMALL } from '../viewer/viewerStyles';
import { worn } from '../viewer/look';
import { createTimeLeft, roundedTimeLeft } from '../../../utils/timeLeft';

export function TransferBar({ progress, label }: { progress: number; label: string }) {
	const { t } = useTranslation();
	const [left] = useState(createTimeLeft);
	const [seconds, setSeconds] = useState<number | null>(null);
	useEffect(() => { left.push(progress, performance.now()); }, [left, progress]);
	// Once a second, not with every piece: a figure that can be read, and that grows when nothing arrives.
	useEffect(() => {
		const timer = window.setInterval(() => setSeconds(left.seconds(performance.now())), 1000);
		return () => window.clearInterval(timer);
	}, [left]);
	const say = seconds === null || progress >= 1 ? null : roundedTimeLeft(seconds);
	// One line under the bar, out of the status line: a screen reader would say every percent aloud.
	const percent = Math.round(progress * 100);
	const line = t('viewer.send.percent', { percent }) + (say ? ' · ' + t(say.unit === 'seconds' ? 'viewer.send.leftSeconds' : 'viewer.send.leftMinutes', { count: say.count }) : '');
	const dress = worn();
	if (dress) return <dress.Progress percent={percent} line={line} label={label} />;
	return (
		<div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={line} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
			<div style={{ height: 6, borderRadius: RADIUS.segment, background: T.viewer.track, overflow: 'hidden' }}>
				<div style={{ width: `${percent}%`, height: '100%', background: T.white }} />
			</div>
			<span style={{ ...SMALL, fontVariantNumeric: 'tabular-nums' }}>{line}</span>
		</div>
	);
}
