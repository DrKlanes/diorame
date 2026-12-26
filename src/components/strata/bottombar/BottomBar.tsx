import { useStrata } from '../StrataContext';
import { useTheme } from '../../../design-system/useTheme';
import { DRAW_BAR_LEFT } from '../../../utils/panelLayout';
import { lazyPanel } from '../lazyPanel';
import { DrawingToolbar } from './DrawingToolbar';

const CameraBar = lazyPanel(() => import('./CameraBar').then(m => m.CameraBar));

export function BottomBar() {
	const { state } = useStrata();
	const { dark } = useTheme();
	const mode = state.mode;

	return (
		<div style={{
			position: 'absolute',
			bottom: 'max(12px, calc(env(safe-area-inset-bottom, 0px) + 12px))',
			left: mode === 'cinematic' ? '50%' : DRAW_BAR_LEFT,
			transform: 'translateX(-50%)',
			zIndex: 50,
		}}>
			{mode === 'cinematic' ? (
				<CameraBar dark={dark} />
			) : (
				<DrawingToolbar dark={dark} />
			)}
		</div>
	);
}
