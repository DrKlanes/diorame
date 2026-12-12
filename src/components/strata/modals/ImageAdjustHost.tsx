import { lazy, Suspense, useEffect, useState } from 'react';
import { IMAGE_ADJUST_EVENT } from '../../../utils/imageAdjust';

const ImageAdjustPanel = lazy(() => import('./ImageAdjustPanel'));

// Mounted once (App): opens the background panel of a picture when utils/imageAdjust.ts asks for it (v3.30.2).
export function ImageAdjustHost({ dark }: { dark: boolean }) {
	const [shapeId, setShapeId] = useState<string | null>(null);
	useEffect(() => {
		const open = (e: Event) => setShapeId((e as CustomEvent<string>).detail);
		window.addEventListener(IMAGE_ADJUST_EVENT, open);
		return () => window.removeEventListener(IMAGE_ADJUST_EVENT, open);
	}, []);
	if (!shapeId) return null;
	return (
		<Suspense fallback={null}>
			<ImageAdjustPanel shapeId={shapeId} dark={dark} onClose={() => setShapeId(null)} />
		</Suspense>
	);
}
